import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import type * as E from '../../domain/entities';
import { formatIntl } from '../../domain/phone';
import { refreshBrowserStatus } from './bridge';

function instanceNameFor(tenantId: string) { return `rf-${tenantId}`; }

/** O chip pedido (da loja de quem pede) ou, sem id, o chip principal. */
export function chipFor(d: Deps, tenantId: string, chipId?: string | null): E.WhatsAppInstance | null {
  if (!chipId) return d.repos.instances.getByTenant(tenantId);
  const i = d.repos.instances.get(chipId);
  if (!i || i.tenantId !== tenantId) throw new DomainError('NOT_FOUND', 'Chip não encontrado');
  return i;
}

/** POST /whatsapp/instance — cria a instância na Evolution API e guarda o token cifrado. */
export async function createInstance(d: Deps, actor: Actor, chipId?: string | null) {
  const tenantId = tenantOf(actor);
  const t = d.repos.tenants.get(tenantId)!;
  let inst = chipFor(d, tenantId, chipId);
  if (inst?.mode === 'browser') throw new DomainError('CONFLICT', 'Este chip roda num computador da loja: conecte por lá ou mude para o servidor');
  const name = inst?.instanceName ?? instanceNameFor(tenantId);
  const webhookUrl = `${d.config.publicUrl}/api/v1/webhooks/whatsapp/${t.tenantKey}`;
  // o token é definido por nós e gravado ANTES de criar: a Evolution já dispara QRCODE_UPDATED durante o
  // /instance/create. Reaproveita o token atual (reconexões) para os webhooks nunca ficarem sem autenticação.
  const token = inst?.tokenEnc ? d.cipher.decrypt(inst.tokenEnc) : d.ids.next('evo').replace(/[^\w-]/g, '');
  const now = d.clock.now();
  const draft: E.WhatsAppInstance = { id: inst?.id ?? d.ids.next('wa'), tenantId, instanceName: name, number: inst?.number ?? null, server: inst?.server ?? 'srv-wa-01', status: 'qr_pending', tokenEnc: d.cipher.encrypt(token), statusSince: now, msgsToday: inst?.msgsToday ?? 0, qr: null, uptimePermille: inst?.uptimePermille ?? 1000 };
  d.repos.instances.upsert(draft);
  let r: Awaited<ReturnType<typeof d.whatsapp.createInstance>>;
  try { r = await d.whatsapp.createInstance(name, webhookUrl, token); }
  catch (e) { if (inst) d.repos.instances.upsert(inst); throw e; }
  inst = { ...draft, tokenEnc: r.token && r.token !== token ? d.cipher.encrypt(r.token) : draft.tokenEnc, qr: r.qr };
  d.repos.instances.upsert(inst);
  audit(d, actor, 'whatsapp.instance.created', inst.id);
  return instanceDto(inst, d);
}

export async function getQr(d: Deps, actor: Actor, chipId?: string | null) {
  const inst = chipFor(d, tenantOf(actor), chipId);
  if (!inst) throw new DomainError('NOT_FOUND', 'Crie a instância antes de pedir o QR code');
  if (inst.status === 'connected') return { status: inst.status, qr: null };
  if (inst.mode === 'browser') return { status: inst.status, qr: null, browser: true }; // o QR é o do WhatsApp Web, na aba da loja
  const r = await d.whatsapp.getQr(inst.instanceName);
  if (r.qr) d.repos.instances.upsert({ ...inst, qr: r.qr, status: 'qr_pending' });
  return { status: 'qr_pending', qr: r.qr ?? inst.qr, pairingCode: r.pairingCode ?? null, qrExpiresIn: qrExpiresIn(inst, d.clock.now()), canSimulate: !!d.qrSimulator };
}

export async function getStatus(d: Deps, actor: Actor, chipId?: string | null) {
  const tenantId = tenantOf(actor);
  const inst = chipFor(d, tenantId, chipId);
  if (!inst) return { status: 'disconnected', number: null, mode: 'server', connector: { paired: false, online: false } };
  if (inst.mode === 'browser') { refreshBrowserStatus(d, inst.instanceName); return instanceDto(d.repos.instances.get(inst.id) ?? inst, d); }
  try {
    const st = await d.whatsapp.getStatus(inst.instanceName);
    const mapped: E.InstanceStatus = st === 'open' ? 'connected' : st === 'connecting' ? 'qr_pending' : 'disconnected';
    if (mapped !== inst.status && !(inst.status === 'qr_pending' && mapped === 'disconnected')) {
      d.repos.instances.upsert({ ...inst, status: mapped, statusSince: d.clock.now() });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId, instanceId: inst.id, status: mapped, at: d.clock.now() });
      return instanceDto({ ...inst, status: mapped, statusSince: d.clock.now() }, d);
    }
  } catch (e) { d.logger.warn('evolution status failed', { err: String(e) }); }
  return instanceDto(d.repos.instances.get(inst.id) ?? inst, d);
}

export async function disconnect(d: Deps, actor: Actor, chipId?: string | null) {
  const tenantId = tenantOf(actor);
  const inst = chipFor(d, tenantId, chipId);
  if (!inst) throw new DomainError('NOT_FOUND', 'Instância não encontrada');
  // modo navegador: a extensão perde o acesso (o WhatsApp Web da loja continua logado no computador dela)
  if (inst.mode === 'browser') d.repos.instances.setConnector(inst.id, { hash: null });
  else await d.whatsapp.disconnect(inst.instanceName);
  d.repos.instances.upsert({ ...inst, status: 'disconnected', statusSince: d.clock.now(), qr: null });
  d.events.publish({ type: 'InstanceStatusChanged', tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
  audit(d, actor, 'whatsapp.disconnected', inst.id);
  return { status: 'disconnected' };
}

/** Segundos até a Evolution renovar o QR (o código expira a cada ~45 s desde que a instância entrou em qr_pending). */
export const QR_TTL_SEC = 45;
export function qrExpiresIn(i: E.WhatsAppInstance, now: number) { return QR_TTL_SEC - (Math.max(0, Math.floor((now - i.statusSince) / 1000)) % QR_TTL_SEC); }

export function instanceDto(i: E.WhatsAppInstance, d?: Deps) {
  const pending = i.status === 'qr_pending';
  const browser = i.mode === 'browser';
  const b = browser && d?.bridge ? d.bridge.info(i.instanceName) : null;
  return { id: i.id, status: i.status, number: i.number ? formatIntl(i.number) : null, server: i.server, qr: pending && !browser ? i.qr : null,
    qrExpiresIn: pending && d && !browser ? qrExpiresIn(i, d.clock.now()) : null, canSimulate: !!d?.qrSimulator && !browser,
    mode: i.mode ?? 'server',
    // extensão do navegador: pareada? online agora? WhatsApp Web logado? IP (parcial) e versão do último contato
    // computador cadastrado (programa do Windows com vários chips) conta como pareado
    device: !!i.deviceId,
    connector: { paired: !!i.connectorHash || !!i.deviceId, online: !!b?.online, waState: b?.hello?.waState ?? null, lastSeenAt: b?.lastSeen ?? i.connectorSeenAt ?? null, ip: i.connectorIp ?? null, version: i.connectorVersion ?? null } };
}

/** POST /whatsapp/simulate-scan — só existe com o FakeEvolutionApiServer (dev/QA): equivale a ler o QR no celular. */
export async function simulateScan(d: Deps, actor: Actor, chipId?: string | null) {
  if (!d.qrSimulator) throw new DomainError('NOT_FOUND', 'Simulação indisponível');
  const tenantId = tenantOf(actor);
  const inst = chipFor(d, tenantId, chipId);
  if (!inst) throw new DomainError('NOT_FOUND', 'Crie a instância antes de ler o QR code');
  const owner = d.repos.users.listByTenant(tenantId).find((u) => u.role === 'owner');
  const n = d.repos.instances.listByTenant(tenantId).findIndex((i) => i.id === inst.id);
  // chips extras de teste ganham números diferentes do principal
  const phone = inst.number ?? (n > 0 ? `+55859910422${String(80 + n).padStart(2, '0')}` : owner?.phone ?? '+5585991042280');
  await d.qrSimulator.scan(inst.instanceName, phone.replace(/\D/g, ''));
  return instanceDto(d.repos.instances.get(inst.id)!, d);
}
