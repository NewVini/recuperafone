import { createHash, randomBytes } from 'node:crypto';
import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import type * as E from '../../domain/entities';
import { normalizeE164 } from '../../domain/phone';
import { handleWhatsAppEvents } from './handleWebhook';
import { scheduleHistorySync } from './syncHistory';
import { instanceDto } from './instance';

/**
 * WhatsApp no navegador da loja: a extensão "Recuperafone Conector" roda dentro do WhatsApp Web (IP da loja) e o
 * servidor só manda ordens. Aqui: código de conexão, autenticação da extensão, presença, ordens, resultados e eventos.
 */
export const CONNECTOR_PREFIX = 'rfc_';
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
/** IP mostrado ao dono só com o começo (o suficiente para ver que é a internet da loja, não o servidor). */
const maskIp = (ip: string | null | undefined) => {
  if (!ip) return null;
  const v4 = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (v4) return `${v4[1]}.${v4[2]}.x.x`;
  const parts = ip.split(':').filter(Boolean);
  return parts.length ? `${parts.slice(0, 2).join(':')}:…` : null;
};

/** Registro da instância da loja (no modo navegador não há nada a criar na Evolution). */
function ensureInstance(d: Deps, tenantId: string): E.WhatsAppInstance {
  if (!d.repos.instances.getByTenant(tenantId)) {
    d.repos.instances.upsert({ id: d.ids.next('wa'), tenantId, instanceName: `rf-${tenantId}`, number: null, server: 'browser', status: 'disconnected', tokenEnc: null, statusSince: d.clock.now(), msgsToday: 0, qr: null, uptimePermille: 1000 });
  }
  return d.repos.instances.getByTenant(tenantId)!;
}

/** Status da instância no modo navegador: extensão online? WhatsApp Web logado? Publica a mudança e sincroniza ao conectar. */
export function refreshBrowserStatus(d: Deps, instanceName: string) {
  const inst = d.repos.instances.getByName(instanceName);
  if (!inst || inst.mode !== 'browser' || !d.bridge) return;
  const i = d.bridge.info(instanceName);
  const status: E.InstanceStatus = !i.online ? 'disconnected' : i.hello?.waState === 'connected' ? 'connected' : 'qr_pending';
  const number = i.hello?.number ? normalizeE164(i.hello.number) ?? inst.number : inst.number;
  if (status === inst.status && number === inst.number) return;
  const wasConnected = inst.status === 'connected';
  d.repos.instances.upsert({ ...inst, status, statusSince: d.clock.now(), number, qr: null });
  d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, status, at: d.clock.now() });
  audit(d, null, `whatsapp.browser.${status}`, inst.id, {}, inst.tenantId);
  // acabou de conectar: equaliza as conversas com o que o WhatsApp Web já tem (só leitura)
  if (status === 'connected' && !wasConnected) scheduleHistorySync(d, inst.tenantId);
}

/** Estado completo para a tela de configuração. */
export function whatsappStatusDto(d: Deps, tenantId: string) {
  const inst = d.repos.instances.getByTenant(tenantId);
  if (!inst) return { status: 'disconnected', number: null, mode: 'server' as const, connector: { paired: false, online: false } };
  return instanceDto(inst, d);
}

/** PUT /whatsapp/mode — onde o WhatsApp da loja roda: 'server' (Evolution) ou 'browser' (extensão no WhatsApp Web). */
export function setWhatsAppMode(d: Deps, actor: Actor, mode: E.WhatsAppMode) {
  const tenantId = tenantOf(actor);
  const inst = ensureInstance(d, tenantId);
  if ((inst.mode ?? 'server') !== mode) {
    d.repos.instances.setMode(inst.id, mode);
    // o status passa a vir do outro lado; a sessão antiga não fala mais pela loja (nada de resposta em dobro)
    d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
    d.events.publish({ type: 'InstanceStatusChanged', tenantId, status: 'disconnected', at: d.clock.now() });
    audit(d, actor, 'whatsapp.mode', inst.id, { from: inst.mode ?? 'server', to: mode });
    if (mode === 'browser') refreshBrowserStatus(d, inst.instanceName);
  }
  return whatsappStatusDto(d, tenantId);
}

/** POST /whatsapp/bridge/pair — código de conexão da extensão. Um por loja: gerar outro desconecta o anterior. */
export function pairConnector(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const inst = ensureInstance(d, tenantId);
  const token = CONNECTOR_PREFIX + randomBytes(24).toString('base64url');
  d.repos.instances.setConnector(inst.id, { hash: hashToken(token), seenAt: null, ip: null, version: null });
  audit(d, actor, 'whatsapp.connector.paired', inst.id);
  return { token };
}

/** POST /whatsapp/bridge/unpair — a extensão deixa de falar pela loja (não desloga o WhatsApp Web dela). */
export function unpairConnector(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const inst = d.repos.instances.getByTenant(tenantId);
  if (inst) {
    d.repos.instances.setConnector(inst.id, { hash: null });
    audit(d, actor, 'whatsapp.connector.unpaired', inst.id);
  }
  return whatsappStatusDto(d, tenantId);
}

/** Autentica a extensão (Authorization: Bearer rfc_…). */
export function connectorInstance(d: Deps, authorization: string | undefined): E.WhatsAppInstance {
  const m = /^Bearer\s+(rfc_[\w-]{20,})$/.exec(authorization ?? '');
  if (!m) throw new DomainError('UNAUTHORIZED', 'Conector não autenticado');
  const inst = d.repos.instances.getByConnectorHash(hashToken(m[1]));
  if (!inst) throw new DomainError('UNAUTHORIZED', 'Código de conexão inválido ou substituído: conecte a extensão de novo pelo painel');
  const t = d.repos.tenants.get(inst.tenantId);
  if (!t || t.status === 'suspended') throw new DomainError('SUSPENDED', 'Loja suspensa');
  return inst;
}

function bridgeOf(d: Deps) { if (!d.bridge) throw new DomainError('NOT_FOUND', 'Modo navegador indisponível neste servidor'); return d.bridge; }

/** POST /bridge/hello — a extensão conta se o WhatsApp Web está logado (a cada minuto e quando muda). */
export function bridgeHello(d: Deps, inst: E.WhatsAppInstance, body: any, ip: string | null) {
  const waState = body?.waState === 'connected' ? 'connected' : body?.waState === 'qr' ? 'qr' : 'loading';
  const number = typeof body?.number === 'string' ? body.number.replace(/\D/g, '').slice(0, 15) || null : null;
  const version = typeof body?.version === 'string' ? body.version.slice(0, 20) : null;
  d.repos.instances.setConnector(inst.id, { seenAt: d.clock.now(), ip: maskIp(ip), version });
  bridgeOf(d).hello(inst.instanceName, { waState, number, pushName: typeof body?.pushName === 'string' ? body.pushName.slice(0, 80) : null, version });
  refreshBrowserStatus(d, inst.instanceName);
  const active = inst.mode === 'browser';
  return { active, store: d.repos.tenants.get(inst.tenantId)?.name ?? null, message: active ? null : 'A loja está usando o WhatsApp no servidor. Troque para "No navegador" em Configuração para ativar a extensão.' };
}

/** GET /bridge/commands — long-poll das ordens (também conta como sinal de vida da extensão). */
export async function bridgePoll(d: Deps, inst: E.WhatsAppInstance, waitMs: number) {
  if (inst.mode !== 'browser') { await new Promise((r) => setTimeout(r, Math.min(waitMs, 5_000))); return { active: false, commands: [] }; }
  const commands = await bridgeOf(d).poll(inst.instanceName, Math.max(0, Math.min(25_000, waitMs)));
  return { active: true, commands };
}

/** POST /bridge/results — resultado das ordens executadas no WhatsApp Web. */
export function bridgeResults(d: Deps, inst: E.WhatsAppInstance, body: any) {
  const list = (Array.isArray(body?.results) ? body.results : []).slice(0, 50)
    .filter((r: any) => r && typeof r.id === 'string')
    .map((r: any) => ({ id: r.id.slice(0, 64), ok: !!r.ok, data: r.data, error: typeof r.error === 'string' ? r.error.slice(0, 300) : undefined }));
  bridgeOf(d).results(inst.instanceName, list);
  return { ok: true };
}

/** POST /bridge/events — mensagens do WhatsApp Web, pelo mesmo caminho dos webhooks (IA, filas, espelho do celular). */
export async function bridgeEvents(d: Deps, inst: E.WhatsAppInstance, body: any) {
  if (inst.mode !== 'browser') return { processed: 0, results: [], ignored: 'server_mode' };
  const tenant = d.repos.tenants.get(inst.tenantId)!;
  const events = d.whatsapp.parseWebhook({ source: 'rf-bridge', instance: inst.instanceName, events: Array.isArray(body?.events) ? body.events : [] });
  return handleWhatsAppEvents(d, tenant, inst, events);
}
