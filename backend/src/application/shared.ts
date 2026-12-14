import type * as P from '../ports';
import type { SecurityGuard } from './security/guard';
import type * as E from '../domain/entities';
import { DomainError } from '../domain/errors';
import { localDay, localMonth, startOfLocalDay } from '../domain/time';
import { createHash } from 'node:crypto';

/** Dependências injetadas em todos os casos de uso (montadas no composition root). */
export interface AppConfig {
  env: 'production' | 'development' | 'test';
  publicUrl: string;
  accessTtlSec: number;
  refreshTtlSec: number;
  tzOffsetMin: number;
  aiDefault: { provider: string; model: string };
  evolutionUrl: string;
  /** chave usada para derivar o hash de telefone dos leads (pseudonimização) */
  leadPepper: string;
  /**
   * Ritmo humano no WhatsApp real (anti-banimento): pausa de leitura, tique azul, "digitando…" proporcional
   * ao texto e uma única resposta para rajadas de mensagens. Desligado nos testes (respostas síncronas).
   */
  humanize?: boolean;
  /** Lastlink: credenciais por variável de ambiente (têm prioridade sobre as salvas no painel admin) */
  lastlink?: { clientId?: string; clientSecret?: string };
  /** endereço público do painel (links de afiliado, retorno do checkout); padrão = publicUrl */
  appUrl?: string;
  /** banco, pasta de backups, status do servidor (gerado pelo root a cada minuto) e IPs que nunca são bloqueados */
  dbPath?: string; backupDir?: string | null; hostStatusFile?: string | null; trustedIps?: string[]; banLogFile?: string | null;
  /** atrasos (ms) das sincronizações do histórico depois que o chip conecta; vazio desliga */
  historySyncDelaysMs?: number[];
  /** intervalo entre buscas de foto de perfil (ritmo humano) */
  avatarDelayMs?: number;
  /** espera antes da segunda tentativa quando o provedor de IA falha (antes de chamar a equipe) */
  aiRetryDelayMs?: number;
}

export interface Deps {
  repos: P.Repositories;
  uow: P.UnitOfWork;
  clock: P.Clock;
  ids: P.IdGenerator;
  events: P.EventBus;
  logger: P.Logger;
  hasher: P.PasswordHasher;
  tokens: P.TokenService;
  cipher: P.SecretCipher;
  whatsapp: P.WhatsAppGateway;
  /** WhatsApp no navegador da loja: canal com a extensão (presente quando o app sobe com o hub) */
  bridge?: P.BrowserBridge;
  /** cofre de sessões (programa do Windows); ausente = só o modo com QR */
  sessionVault?: P.SessionVault;
  llm: P.LLMProviderFactory;
  vision: P.ImageToTextFactory;
  payments: P.PaymentGateway;
  /** agendas externas (Google Agenda, Calendly) para a IA marcar reuniões */
  calendar: P.CalendarGateway;
  config: AppConfig;
  /** Lastlink (gateway do SaaS): monta o cliente com as credenciais (env ou painel admin). */
  lastlinkFactory?: (creds: { clientId: string; clientSecret: string }) => P.LastlinkApi;
  /** Centro de segurança: firewall da aplicação, bloqueio automático, eventos, CAPTCHA, 2FA pendente, métricas. */
  guard?: SecurityGuard;
  /** Só em desenvolvimento/QA com o FakeEvolutionApiServer: simula a leitura do QR code. */
  qrSimulator?: { scan(instanceName: string, number: string): Promise<unknown> } | null;
}

/** Quem está executando a ação (vem do token já validado). */
export interface Actor { userId: string; tenantId: string | null; role: E.Role; name: string; ip?: string | null }

export function tenantOf(actor: Actor): string {
  if (!actor.tenantId) throw new DomainError('FORBIDDEN', 'Ação exige uma loja');
  return actor.tenantId;
}

export function audit(d: Deps, actor: Actor | null, action: string, target: string | null, meta: Record<string, unknown> = {}, tenantId?: string | null) {
  d.repos.audit.insert({ id: d.ids.next('aud'), tenantId: tenantId ?? actor?.tenantId ?? null, userId: actor?.userId ?? null, actor: actor?.name ?? 'sistema', action, target, meta, ip: actor?.ip ?? null, createdAt: d.clock.now() });
}

export const today = (d: Deps) => localDay(d.clock.now(), d.config.tzOffsetMin);
export const thisMonth = (d: Deps) => localMonth(d.clock.now(), d.config.tzOffsetMin);
export function monthStart(d: Deps): number {
  const m = thisMonth(d);
  return startOfLocalDay(Date.parse(m + '-01T12:00:00Z'), d.config.tzOffsetMin);
}
export function phoneHash(d: Deps, tenantId: string, phone: string) { return createHash('sha256').update(`${d.config.leadPepper}:${tenantId}:${phone}`).digest('hex'); }

export function requireFound<T>(v: T | null | undefined, what: string): T {
  if (v == null) throw new DomainError('NOT_FOUND', `${what} não encontrado(a)`);
  return v;
}

export function clampLimit(n: unknown, def = 30, max = 100): number {
  const v = Number(n ?? def);
  return Number.isFinite(v) ? Math.max(1, Math.min(max, Math.trunc(v))) : def;
}
