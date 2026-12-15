import { join, dirname } from 'node:path';
import { LastlinkClient } from './infrastructure/billing/LastlinkClient';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import type { Deps, AppConfig } from './application/shared';
import type { Clock, SessionVault, WhatsAppGateway } from './ports';
import { openDatabase, SqliteUnitOfWork, type DB } from './infrastructure/persistence/sqlite/db';
import { HttpCalendarGateway } from './infrastructure/calendar/HttpCalendarGateway';
import { createSqliteRepositories } from './infrastructure/persistence/sqlite/repositories';
import { SystemClock, FixedClock, UuidIdGenerator, InMemoryEventBus } from './infrastructure/events/system';
import { JsonLogger } from './infrastructure/logging/logger';
import { ScryptPasswordHasher } from './infrastructure/security/scrypt';
import { HmacJwtService } from './infrastructure/security/jwt';
import { AesGcmCipher } from './infrastructure/security/aesgcm';
import { EvolutionApiGateway } from './infrastructure/whatsapp/EvolutionApiGateway';
import { AllowlistWhatsAppGateway } from './infrastructure/whatsapp/AllowlistWhatsAppGateway';
import { BridgeHub, BrowserBridgeGateway, RoutingWhatsAppGateway } from './infrastructure/whatsapp/BrowserBridge';
import { HttpSessionVault } from './infrastructure/whatsapp/HttpSessionVault';
import { refreshBrowserStatus } from './application/whatsapp/bridge';
import { DefaultLLMProviderFactory } from './infrastructure/ai/factory';
import { GEMINI_DEFAULT_MODEL } from './infrastructure/ai/GeminiProvider';
import { DefaultImageToTextFactory } from './infrastructure/vision/providers';
import { HmacPaymentGateway } from './infrastructure/payments/HmacPaymentGateway';
import { SecurityGuard } from './application/security/guard';
import { createHttpServer } from './infrastructure/http/server';
import { JobWorker } from './infrastructure/jobs/worker';
import { DEFAULT_PLANS } from './domain/plans';
import { startNotifications } from './application/notifications/notifications';

/**
 * Composition root: lê a configuração e liga as portas aos adaptadores (injeção de dependência manual).
 * Usado por main.ts (produção/dev/QA) e pelos testes de integração (com overrides).
 */
export interface AppEnv {
  NODE_ENV?: string; PORT?: string; DB_PATH?: string; JWT_SECRET?: string; MASTER_KEY?: string; FIXED_NOW?: string;
  PUBLIC_URL?: string; ALLOWED_ORIGINS?: string; EVOLUTION_URL?: string; EVOLUTION_API_KEY?: string; WHATSAPP_WEBHOOK_SECRET?: string;
  PAYMENTS_WEBHOOK_SECRET?: string; AI_PROVIDER?: string; AI_MODEL?: string; GEMINI_API_KEY?: string; OPENAI_API_KEY?: string; OPENAI_BASE_URL?: string;
  /** quota global do provedor da plataforma (req/min). Default 8 pra ficar abaixo do tier free do Gemini (10) com margem. */
  AI_RATE_LIMIT_PER_MIN?: string;
  /** janela (ms) para agrupar rajadas numa única chamada LLM (debounce da conversa). Default 20000. */
  AI_REPLY_DEBOUNCE_MS?: string;
  GOOGLE_VISION_API_KEY?: string; LEAD_PEPPER?: string; SCRYPT_N?: string; LOG_SILENT?: string; TRUST_PROXY?: string;
  LASTLINK_CLIENT_ID?: string; LASTLINK_CLIENT_SECRET?: string; LASTLINK_API_URL?: string; LASTLINK_SCOPE?: string; APP_URL?: string;
  /** agenda: conta de serviço do Google (JSON cru ou base64) e endereços das APIs (testes) */
  GOOGLE_SERVICE_ACCOUNT_JSON?: string; GOOGLE_API_URL?: string; GOOGLE_TOKEN_URL?: string; CALENDLY_API_URL?: string;
  /** números (com DDI) que podem conversar com o chip conectado; vazio = todos. Para testes com WhatsApp real. */
  WHATSAPP_ALLOWLIST?: string;
  /** 1 = ritmo humano (padrão em produção), 0 = desliga */
  WHATSAPP_HUMANIZE?: string;
  /** cofre de sessões (infra/evolution/cofre.mjs): endereço interno e token; sem ele o programa do Windows conecta só com QR */
  SESSION_VAULT_URL?: string; SESSION_VAULT_TOKEN?: string;
  /** backups do banco, status do servidor (gerado pelo root) e IPs que nunca são bloqueados (ex.: o IP do próprio servidor) */
  BACKUP_DIR?: string; HOST_STATUS_FILE?: string; SECURITY_TRUSTED_IPS?: string; SECURITY_BAN_LOG?: string;
}

export interface App { deps: Deps; db: DB; server: ReturnType<typeof createHttpServer>; worker: JobWorker; clock: Clock; config: AppConfig }

export function requireSecrets(env: AppEnv) {
  const prod = (env.NODE_ENV ?? 'development') === 'production';
  const missing = ['JWT_SECRET', 'MASTER_KEY', 'PAYMENTS_WEBHOOK_SECRET', 'WHATSAPP_WEBHOOK_SECRET', 'LEAD_PEPPER'].filter((k) => !(env as any)[k] || String((env as any)[k]).length < 32);
  if (prod && missing.length) throw new Error(`Configuração insegura: defina ${missing.join(', ')} (mínimo 32 caracteres) para subir em produção.`);
}

export function createApp(env: AppEnv, overrides: { whatsapp?: WhatsAppGateway; fetchImpl?: typeof fetch; clock?: Clock; sessionVault?: SessionVault } = {}): App {
  requireSecrets(env);
  const nodeEnv = (env.NODE_ENV ?? 'development') as AppConfig['env'];
  // fora de produção, segredos efêmeros por processo (nunca valores fixos no código)
  const eph = () => randomBytes(32).toString('hex');
  const jwtSecret = env.JWT_SECRET ?? eph();
  const masterKey = env.MASTER_KEY ?? (nodeEnv === 'test' || nodeEnv === 'development' ? 'dev-only-master-key-not-for-production-0001' : eph());
  const db = openDatabase(env.DB_PATH ?? ':memory:');
  const repos = createSqliteRepositories(db);
  // dados de referência: planos padrão (o admin pode alterar depois)
  if (!repos.plans.list().length) for (const p of DEFAULT_PLANS) repos.plans.upsert(p);
  const clock = overrides.clock ?? (env.FIXED_NOW ? new FixedClock(env.FIXED_NOW) : new SystemClock());
  const logger = new JsonLogger(undefined, env.LOG_SILENT === '1');
  const cipher = new AesGcmCipher(masterKey);
  const port = Number(env.PORT ?? 8080);
  const config: AppConfig = {
    env: nodeEnv, publicUrl: env.PUBLIC_URL ?? `http://127.0.0.1:${port}`, accessTtlSec: 900, refreshTtlSec: 30 * 86400, tzOffsetMin: -180,
    aiDefault: { provider: env.AI_PROVIDER ?? 'gemini', model: env.AI_MODEL ?? (env.AI_PROVIDER === 'openai_compatible' ? 'gpt-4o-mini' : GEMINI_DEFAULT_MODEL) },
    evolutionUrl: env.EVOLUTION_URL ?? 'http://127.0.0.1:8081', leadPepper: env.LEAD_PEPPER ?? 'dev-lead-pepper',
    humanize: env.WHATSAPP_HUMANIZE !== undefined ? env.WHATSAPP_HUMANIZE === '1' : nodeEnv === 'production',
    historySyncDelaysMs: nodeEnv === 'test' ? [] : [20_000, 90_000],
    avatarDelayMs: nodeEnv === 'test' ? 0 : 4000,
    aiRetryDelayMs: nodeEnv === 'test' ? 0 : 30_000,
    lastlink: { clientId: env.LASTLINK_CLIENT_ID, clientSecret: env.LASTLINK_CLIENT_SECRET },
    appUrl: env.APP_URL,
    dbPath: env.DB_PATH ?? ':memory:', backupDir: env.BACKUP_DIR ?? null, hostStatusFile: env.HOST_STATUS_FILE ?? null,
    trustedIps: (env.SECURITY_TRUSTED_IPS ?? '').split(',').map((x) => x.trim()).filter(Boolean), banLogFile: env.SECURITY_BAN_LOG ?? null,
  };
  const allowlist = AllowlistWhatsAppGateway.parse(env.WHATSAPP_ALLOWLIST);
  const serverWhatsapp = overrides.whatsapp ?? new EvolutionApiGateway(config.evolutionUrl, env.EVOLUTION_API_KEY ?? 'evo-global-key', overrides.fetchImpl ?? fetch);
  // cada loja escolhe onde o WhatsApp roda: no servidor (Evolution) ou no navegador dela (extensão no WhatsApp Web)
  const bridge = new BridgeHub({ logger });
  const baseWhatsapp = new RoutingWhatsAppGateway(serverWhatsapp, new BrowserBridgeGateway(bridge), (name) => repos.instances.getByName(name)?.mode ?? 'server');
  const fetchImpl = overrides.fetchImpl ?? fetch;
  const deps: Deps = {
    repos, uow: new SqliteUnitOfWork(db), clock, ids: new UuidIdGenerator(), events: new InMemoryEventBus(logger), logger,
    hasher: new ScryptPasswordHasher(env.SCRYPT_N ? Number(env.SCRYPT_N) : undefined),
    tokens: new HmacJwtService(jwtSecret, clock), cipher,
    whatsapp: allowlist.length ? new AllowlistWhatsAppGateway(baseWhatsapp, allowlist, logger) : baseWhatsapp,
    bridge,
    sessionVault: overrides.sessionVault ?? (env.SESSION_VAULT_URL && env.SESSION_VAULT_TOKEN ? new HttpSessionVault(env.SESSION_VAULT_URL, env.SESSION_VAULT_TOKEN, fetchImpl) : undefined),
    lastlinkFactory: (c) => new LastlinkClient({ baseUrl: (env.LASTLINK_API_URL ?? 'https://api.lastlink.com').replace(/\/+$/, ''), clientId: c.clientId, clientSecret: c.clientSecret, scope: env.LASTLINK_SCOPE ?? 'catalog:write sales:read' }, fetchImpl),
    llm: new DefaultLLMProviderFactory({ provider: config.aiDefault.provider, model: config.aiDefault.model, geminiKey: env.GEMINI_API_KEY, openaiKey: env.OPENAI_API_KEY, openaiBaseUrl: env.OPENAI_BASE_URL, platformRpm: Number(env.AI_RATE_LIMIT_PER_MIN ?? 8) }, repos, cipher, fetchImpl),
    // imagem e áudio do cliente usam o mesmo modelo do Gemini que o chat (o escolhido em AI_MODEL)
    vision: new DefaultImageToTextFactory({ googleVisionKey: env.GOOGLE_VISION_API_KEY, geminiKey: env.GEMINI_API_KEY, model: config.aiDefault.provider === 'gemini' ? config.aiDefault.model : undefined }, repos, cipher, fetchImpl),
    payments: new HmacPaymentGateway(env.PAYMENTS_WEBHOOK_SECRET ?? 'dev-payments-webhook-secret', () => clock.now()),
    calendar: new HttpCalendarGateway({ googleServiceAccount: env.GOOGLE_SERVICE_ACCOUNT_JSON, googleApiUrl: env.GOOGLE_API_URL, googleTokenUrl: env.GOOGLE_TOKEN_URL, calendlyApiUrl: env.CALENDLY_API_URL, allowPrivateIcs: nodeEnv === 'test' }, fetchImpl, () => clock.now()),
    config,
  };
  deps.guard = new SecurityGuard(deps);
  // notificações por pessoa (conversa atribuída, mensagem nova): sininho, som e aviso do Windows
  startNotifications(deps);
  // extensão entrou/saiu ou o WhatsApp Web logou/deslogou: status da loja muda na hora
  bridge.onPresence = (name) => { try { refreshBrowserStatus(deps, name); } catch (e) { logger.error('bridge presence failed', { err: String(e) }); } };
  const here = dirname(fileURLToPath(import.meta.url));
  const staticDir = join(here, '..', '..', 'frontend', 'dist');
  const server = createHttpServer(deps, {
    staticDir, allowedOrigins: (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    whatsappWebhookSecret: env.WHATSAPP_WEBHOOK_SECRET ?? 'dev-whatsapp-webhook-secret', trustProxy: env.TRUST_PROXY === '1',
  });
  return { deps, db, server, worker: new JobWorker(deps), clock, config };
}
