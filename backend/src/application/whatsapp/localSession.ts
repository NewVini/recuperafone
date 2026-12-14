import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import type * as E from '../../domain/entities';
import { authenticate } from '../auth/login';
import { pairConnector, setWhatsAppMode, refreshBrowserStatus, type BridgeAuth } from './bridge';

/**
 * Programa do Windows: o motor do WhatsApp roda no computador da loja (IP dela) com a MESMA sessão que estava no servidor,
 * sem ler QR. A sessão sai do servidor antes de chegar ao computador e volta quando a loja quiser; nunca fica ativa nos
 * dois. A entrega usa o cofre (infra/evolution/cofre.mjs); sem ele, o programa mostra o QR.
 */
const busy = new WeakMap<Deps, Set<string>>();
export async function alone<T>(d: Deps, tenantId: string, fn: () => Promise<T>): Promise<T> {
  let set = busy.get(d);
  if (!set) busy.set(d, (set = new Set()));
  if (set.has(tenantId)) throw new DomainError('CONFLICT', 'O WhatsApp da loja já está mudando de lugar. Espere um minuto.');
  set.add(tenantId);
  try { return await fn(); } finally { set.delete(tenantId); }
}

/** POST /whatsapp/local/claim — o dono (com a senha de novo) traz o WhatsApp da loja para este computador. */
export async function claimLocalSession(d: Deps, actor: Actor, body: { password: string; version?: string }) {
  const tenantId = tenantOf(actor);
  const user = d.repos.users.get(actor.userId);
  // a sessão dá acesso ao WhatsApp inteiro da loja: um token de acesso vazado não basta para levá-la
  await authenticate(d, user?.email ?? '', body.password, actor.ip);
  return alone(d, tenantId, async () => {
    const inst = d.repos.instances.getByTenant(tenantId);
    // a loja só troca de modo depois da entrega: até o servidor parar, as mensagens que chegam por ele são atendidas
    const session = inst && d.sessionVault ? await d.sessionVault.release(inst.instanceName) : null;
    setWhatsAppMode(d, actor, 'browser');
    const { token } = pairConnector(d, actor);
    audit(d, actor, 'whatsapp.local.claimed', inst?.id ?? null, { session: !!session, version: body.version ?? null });
    return { token, store: d.repos.tenants.get(tenantId)?.name ?? null, session };
  });
}

/** A loja já teve conexão no servidor (instância na Evolution) e existe cofre: dá para devolver. */
export function canReturn(d: Deps, inst: E.WhatsAppInstance) { return !!d.sessionVault && !!inst.tokenEnc; }

/**
 * POST /bridge/return — o computador (já desconectado) entrega a sessão. Vai para o servidor, que volta a atender sem QR,
 * ou fica guardada (cifrada) até o próximo computador escolhido pela dona receber.
 */
export async function returnLocalSession(d: Deps, auth: BridgeAuth, body: any) {
  const inst = auth.inst;
  // computador entregando um chip que nunca conectou nele: não há sessão para levar, o destino lê o QR
  if (body?.empty === true && auth.device) return handEmpty(d, auth);
  const s = body?.session;
  if (typeof s?.creds !== 'string' || !s.creds || !s.keys || typeof s.keys !== 'object' || Array.isArray(s.keys)) throw new DomainError('VALIDATION', 'Sessão em formato inesperado');
  const keys: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.keys)) if (typeof v === 'string' && k.length <= 240) keys[k] = v;
  return alone(d, inst.tenantId, async () => {
    const now = d.repos.instances.get(inst.id) ?? inst;
    if (now.mode !== 'browser') throw new DomainError('CONFLICT', 'A loja já está usando o WhatsApp no servidor');
    // computador entregando para outro computador: a sessão espera (cifrada) o destino receber
    if (auth.device && now.moveTo && now.moveTo !== 'server' && now.moveTo !== auth.device.id) {
      d.repos.instances.setPlacement(inst.id, { handoffEnc: d.cipher.encrypt(JSON.stringify({ creds: s.creds, keys })), deviceId: null });
      d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
      audit(d, null, 'whatsapp.chip.handed', inst.id, { from: auth.device.id, to: now.moveTo }, inst.tenantId);
      return { ok: true, open: false, handed: true };
    }
    // chip que nunca rodou no servidor e a dona mandou para lá: o servidor conecta pelo QR (a sessão do computador sai)
    if (auth.device && now.moveTo === 'server' && (!d.sessionVault || !canReturn(d, now))) {
      d.repos.instances.setMode(inst.id, 'server');
      d.repos.instances.setPlacement(inst.id, { deviceId: null, moveTo: null, handoffEnc: null });
      d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
      audit(d, null, 'whatsapp.chip.returned_qr', inst.id, {}, inst.tenantId);
      return { ok: true, open: false, qr: true };
    }
    if (!d.sessionVault || !canReturn(d, now)) throw new DomainError('CONFLICT', 'Esta loja ainda não tem conexão no servidor. Troque no painel e leia o QR code.');
    const mode = (m: E.WhatsAppMode) => {
      d.repos.instances.setMode(inst.id, m);
      d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
    };
    // antes de religar lá: as primeiras mensagens que a Evolution entregar já valem
    mode('server');
    let open: boolean;
    try { open = (await d.sessionVault.restore(inst.instanceName, { creds: s.creds, keys })).open; }
    catch (e) {
      // sem saber de que lado a sessão ficou, a loja fica no servidor: o computador não reconecta por cima
      const unknown = e instanceof DomainError && (e.details as any)?.unknown;
      if (!unknown) { mode('browser'); refreshBrowserStatus(d, inst.instanceName); }
      audit(d, null, 'whatsapp.local.return_failed', inst.id, { unknown: !!unknown }, inst.tenantId);
      throw e;
    }
    d.repos.instances.setConnector(inst.id, { hash: null });
    d.repos.instances.setPlacement(inst.id, { deviceId: null, moveTo: null, handoffEnc: null });
    const cur = d.repos.instances.get(inst.id)!;
    if (open && cur.status !== 'connected') {
      d.repos.instances.upsert({ ...cur, status: 'connected', statusSince: d.clock.now() });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: 'connected', at: d.clock.now() });
    }
    audit(d, null, 'whatsapp.local.returned', inst.id, { open }, inst.tenantId);
    return { ok: true, open };
  });
}

/** Entrega sem sessão (o chip nunca conectou neste computador): o destino, servidor ou outro computador, mostra o QR. */
function handEmpty(d: Deps, auth: BridgeAuth) {
  const inst = auth.inst;
  return alone(d, inst.tenantId, async () => {
    const now = d.repos.instances.get(inst.id) ?? inst;
    if (!now.moveTo || now.moveTo === auth.device!.id) throw new DomainError('CONFLICT', 'Este chip não está mudando de lugar');
    if (now.moveTo === 'server') {
      d.repos.instances.setMode(inst.id, 'server');
      d.repos.instances.setPlacement(inst.id, { deviceId: null, moveTo: null, handoffEnc: null });
    } else d.repos.instances.setPlacement(inst.id, { deviceId: null, handoffEnc: null });
    d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
    d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
    audit(d, null, 'whatsapp.chip.handed', inst.id, { from: auth.device!.id, to: now.moveTo, empty: true }, inst.tenantId);
    return { ok: true, open: false, qr: true };
  });
}

const confirmed = new WeakMap<Deps, Set<string>>();
/** O computador conectou com a sessão entregue: a cópia de segurança do servidor sai (uma vez por código da loja). */
export function confirmDelivered(d: Deps, inst: E.WhatsAppInstance) {
  if (!d.sessionVault) return;
  let set = confirmed.get(d);
  if (!set) confirmed.set(d, (set = new Set()));
  const key = `${inst.id}:${inst.connectorHash ?? inst.deviceId}`;
  if (set.has(key)) return;
  set.add(key);
  d.sessionVault.confirm(inst.instanceName).catch((e) => { set!.delete(key); d.logger.warn('session vault confirm failed', { err: String(e) }); });
}

/** O chip foi entregue de novo (outro computador ou outra vez): o próximo "conectou" vale como confirmação. */
export function forgetDelivered(d: Deps, instId: string) {
  const set = confirmed.get(d);
  if (set) for (const k of [...set]) if (k.startsWith(instId + ':')) set.delete(k);
}
