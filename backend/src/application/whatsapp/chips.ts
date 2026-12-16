import { randomBytes } from 'node:crypto';
import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import type * as E from '../../domain/entities';
import { formatIntl } from '../../domain/phone';
import { authenticate } from '../auth/login';
import { DEVICE_PREFIX, hashToken, maskIp, connectorInstance, refreshBrowserStatus, type BridgeAuth } from './bridge';
import { instanceDto } from './instance';
import { alone, forgetDelivered } from './localSession';

/**
 * Vários chips por loja, cada um rodando onde a dona escolher: no servidor (Evolution) ou num dos computadores da loja
 * com o programa do Windows (um computador pode rodar vários chips). A sessão de um chip nunca fica ativa em dois
 * lugares: para mudar de lugar, quem está com ela entrega (o servidor pelo cofre, um computador devolvendo pela ponte) e
 * só então o destino conecta. Um computador só recebe os chips que a dona colocou nele.
 */
export const MAX_CHIPS = 10;
export const MAX_DEVICES = 20;
/** computador sem dar sinal por mais que isto aparece como desligado */
export const DEVICE_ONLINE_MS = 90_000;

const cleanName = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().replace(/\s+/g, ' ').slice(0, max);
const defaultLabel = (i: E.WhatsAppInstance, n: number) => i.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`);

function publishChip(d: Deps, inst: E.WhatsAppInstance) {
  const cur = d.repos.instances.get(inst.id) ?? inst;
  d.events.publish({ type: 'InstanceStatusChanged', tenantId: inst.tenantId, instanceId: inst.id, status: cur.status, at: d.clock.now() });
}

function deviceDto(d: Deps, x: E.Device, chips: E.WhatsAppInstance[]) {
  const online = !!x.lastSeenAt && d.clock.now() - x.lastSeenAt < DEVICE_ONLINE_MS;
  return { id: x.id, name: x.name, platform: x.platform, version: x.version, ip: x.ip, online, lastSeenAt: x.lastSeenAt, createdAt: x.createdAt,
    chips: chips.filter((c) => c.deviceId === x.id).map((c) => c.id) };
}

/** Situação de um chip para a tela: onde roda, se está mudando de lugar e para onde, dono do chip e toggles de IA. */
export function chipDto(d: Deps, i: E.WhatsAppInstance, n: number, devices: Map<string, E.Device>, users?: Map<string, E.User>) {
  const base = instanceDto(i, d);
  const dev = i.deviceId ? devices.get(i.deviceId) ?? null : null;
  const runner = i.mode === 'server' ? 'server' : dev ? 'device' : i.connectorHash ? 'legacy' : 'none';
  let moving: null | { to: 'server' | 'device'; deviceId: string | null; deviceName: string | null; step: string } = null;
  if (i.moveTo) {
    const target = i.moveTo === 'server' ? null : devices.get(i.moveTo) ?? null;
    const holderOnline = !!dev?.lastSeenAt && d.clock.now() - dev.lastSeenAt < DEVICE_ONLINE_MS;
    const targetOnline = !!target?.lastSeenAt && d.clock.now() - target.lastSeenAt < DEVICE_ONLINE_MS;
    const step = dev && !i.handoffEnc
      ? (holderOnline ? `${dev.name} está entregando o chip` : `Esperando ${dev.name} ligar para entregar o chip`)
      : target ? (targetOnline ? `${target.name} está recebendo o chip` : `Esperando ${target.name} ligar para receber o chip`) : 'Voltando para o servidor';
    moving = { to: i.moveTo === 'server' ? 'server' : 'device', deviceId: target?.id ?? null, deviceName: target?.name ?? null, step };
  }
  const owner = i.ownerUserId ? users?.get(i.ownerUserId) ?? d.repos.users.get(i.ownerUserId) : null;
  return { ...base, label: defaultLabel(i, n), primary: n === 0, position: n, runner, deviceId: dev?.id ?? null, deviceName: dev?.name ?? null, moving,
    ownerUserId: owner?.id ?? null, ownerName: owner?.name ?? null, ownerEmail: owner?.email ?? null,
    aiInbound: i.aiInbound !== false, aiOngoing: i.aiOngoing !== false,
    // o servidor já teve esta conexão: a sessão pode voltar para ele sem ler o QR de novo
    serverSession: !!i.tokenEnc };
}

/** GET /whatsapp/chips — chips da loja e computadores ligados a ela. */
export function listChips(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const chips = d.repos.instances.listByTenant(tenantId);
  const devs = d.repos.devices.listByTenant(tenantId);
  const users = d.repos.users.listByTenant(tenantId).filter((u) => !u.disabledAt && (u.role === 'owner' || u.role === 'agent'));
  const byId = new Map(devs.map((x) => [x.id, x]));
  const userById = new Map(users.map((u) => [u.id, u]));
  for (const c of chips) if (c.mode === 'browser') refreshBrowserStatus(d, c.instanceName);
  const fresh = d.repos.instances.listByTenant(tenantId);
  return {
    chips: fresh.map((c, n) => chipDto(d, c, n, byId, userById)),
    devices: devs.map((x) => deviceDto(d, x, fresh)),
    members: users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })),
    limits: { chips: MAX_CHIPS, devices: MAX_DEVICES },
  };
}

function chipOfTenant(d: Deps, tenantId: string, id: string) {
  const i = d.repos.instances.get(id);
  if (!i || i.tenantId !== tenantId) throw new DomainError('NOT_FOUND', 'Chip não encontrado');
  return i;
}
function deviceOfTenant(d: Deps, tenantId: string, id: string) {
  const x = d.repos.devices.get(id);
  if (!x || x.tenantId !== tenantId || x.revokedAt) throw new DomainError('NOT_FOUND', 'Computador não encontrado');
  return x;
}

/** POST /whatsapp/chips — mais um chip. No servidor: depois é só ler o QR. Num computador: o QR aparece no programa. */
export function createChip(d: Deps, actor: Actor, i: { label?: string; runner?: string }) {
  const tenantId = tenantOf(actor);
  const all = d.repos.instances.listByTenant(tenantId);
  if (all.length >= MAX_CHIPS) throw new DomainError('CONFLICT', `Até ${MAX_CHIPS} chips por loja`);
  const label = cleanName(i.label, 40) || `Chip ${all.length + 1}`;
  const runner = i.runner && i.runner !== 'server' ? deviceOfTenant(d, tenantId, i.runner) : null;
  const now = d.clock.now();
  const inst: E.WhatsAppInstance = {
    id: d.ids.next('wa'), tenantId, instanceName: all.length ? `rf-${tenantId}-${randomBytes(4).toString('hex')}` : `rf-${tenantId}`, number: null,
    server: runner ? 'browser' : 'srv-wa-01', status: 'disconnected', tokenEnc: null, statusSince: now, msgsToday: 0, qr: null, uptimePermille: 1000,
    label, position: d.repos.instances.nextPosition(tenantId), createdAt: now,
  };
  d.repos.instances.upsert(inst);
  if (runner) { d.repos.instances.setMode(inst.id, 'browser'); d.repos.instances.setPlacement(inst.id, { deviceId: runner.id }); }
  audit(d, actor, 'whatsapp.chip.created', inst.id, { runner: runner ? 'device' : 'server' });
  publishChip(d, inst);
  return listChips(d, actor);
}

/** PATCH /whatsapp/chips/:id — nome, ordem, dono (email do atendente) e toggles de IA (receptiva / ongoing). */
export function updateChip(d: Deps, actor: Actor, id: string, i: { label?: string; position?: number; ownerUserId?: string | null; aiInbound?: boolean; aiOngoing?: boolean }) {
  const tenantId = tenantOf(actor);
  const inst = chipOfTenant(d, tenantId, id);
  if (i.label !== undefined) {
    const label = cleanName(i.label, 40);
    if (!label) throw invalid('Dê um nome ao chip');
    d.repos.instances.setPlacement(inst.id, { label });
  }
  if (i.position !== undefined) {
    const list = d.repos.instances.listByTenant(tenantId).filter((c) => c.id !== inst.id);
    const at = Math.max(0, Math.min(list.length, Math.floor(i.position)));
    list.splice(at, 0, inst);
    list.forEach((c, n) => d.repos.instances.setPlacement(c.id, { position: n }));
  }
  if (i.ownerUserId !== undefined) {
    if (i.ownerUserId === null || i.ownerUserId === '') {
      d.repos.instances.setPlacement(inst.id, { ownerUserId: null });
    } else {
      const u = d.repos.users.get(i.ownerUserId);
      if (!u || u.tenantId !== tenantId || u.disabledAt) throw invalid('Esse atendente não é da sua loja ou está desativado');
      if (u.role !== 'owner' && u.role !== 'agent') throw invalid('Só a dona ou um atendente podem ser dono do chip');
      d.repos.instances.setPlacement(inst.id, { ownerUserId: u.id });
      // garante que o atendente dono atende o próprio chip; sem apagar as outras filas/chips que já atende
      if (u.role === 'agent') {
        const perms = u.perms ?? { queues: null, chips: null, seeAll: false };
        if (perms.chips && !perms.chips.includes(inst.id)) {
          const next = { ...perms, chips: [...perms.chips, inst.id] };
          d.repos.users.update({ ...u, perms: next });
        }
      }
    }
  }
  if (i.aiInbound !== undefined) d.repos.instances.setPlacement(inst.id, { aiInbound: !!i.aiInbound });
  if (i.aiOngoing !== undefined) d.repos.instances.setPlacement(inst.id, { aiOngoing: !!i.aiOngoing });
  audit(d, actor, 'whatsapp.chip.updated', inst.id);
  publishChip(d, inst);
  return listChips(d, actor);
}

/**
 * POST /whatsapp/chips/:id/place {runner} — onde o chip roda: 'server' ou o id de um computador da loja.
 * Se a sessão está em outro lugar, a mudança fica pendente até quem está com ela entregar (o servidor entrega na hora).
 */
export function placeChip(d: Deps, actor: Actor, id: string, runner: string) {
  const tenantId = tenantOf(actor);
  const inst = chipOfTenant(d, tenantId, id);
  const now = d.clock.now();
  if (runner === 'server') {
    if (inst.mode === 'server') d.repos.instances.setPlacement(inst.id, { moveTo: null, handoffEnc: null });
    else if (inst.deviceId) d.repos.instances.setPlacement(inst.id, { moveTo: 'server', handoffEnc: null });
    else {
      // extensão ou programa antigo (sem computador cadastrado): para de falar pela loja; o servidor conecta pelo QR
      d.repos.instances.setConnector(inst.id, { hash: null });
      d.repos.instances.setMode(inst.id, 'server');
      d.repos.instances.setPlacement(inst.id, { moveTo: null, handoffEnc: null, deviceId: null });
      d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: now, qr: null });
    }
  } else {
    const dev = deviceOfTenant(d, tenantId, runner);
    if (inst.deviceId === dev.id && inst.mode === 'browser') d.repos.instances.setPlacement(inst.id, { moveTo: null });
    else {
      if (inst.mode === 'browser' && !inst.deviceId && inst.connectorHash) d.repos.instances.setConnector(inst.id, { hash: null });
      // já em trânsito para outro computador: a sessão guardada vai para o novo destino
      d.repos.instances.setPlacement(inst.id, { moveTo: dev.id });
    }
  }
  audit(d, actor, 'whatsapp.chip.placed', inst.id, { to: runner === 'server' ? 'server' : 'device' });
  publishChip(d, inst);
  return listChips(d, actor);
}

/** POST /whatsapp/chips/:id/cancel-move — desiste da mudança (o chip continua onde está). */
export function cancelMove(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const inst = chipOfTenant(d, tenantId, id);
  // a sessão já saiu de um computador e está guardada aqui: não dá para cancelar, só escolher outro destino
  if (inst.handoffEnc) throw new DomainError('CONFLICT', 'O chip já saiu do computador anterior: escolha onde ele vai rodar');
  d.repos.instances.setPlacement(inst.id, { moveTo: null });
  audit(d, actor, 'whatsapp.chip.move_canceled', inst.id);
  publishChip(d, inst);
  return listChips(d, actor);
}

/** DELETE /whatsapp/chips/:id — remove um chip extra (o principal fica). O computador que rodava sai do WhatsApp. */
export async function deleteChip(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const inst = chipOfTenant(d, tenantId, id);
  if (d.repos.instances.getByTenant(tenantId)?.id === inst.id) throw new DomainError('CONFLICT', 'O chip principal não pode ser removido: desconecte ou troque o número dele');
  if (inst.mode === 'server' && inst.tokenEnc) await d.whatsapp.disconnect(inst.instanceName).catch((e) => d.logger.warn('evolution disconnect failed', { err: String(e) }));
  d.repos.instances.delete(inst.id);
  audit(d, actor, 'whatsapp.chip.deleted', inst.id);
  d.events.publish({ type: 'InstanceStatusChanged', tenantId, instanceId: inst.id, status: 'disconnected', at: d.clock.now() });
  return listChips(d, actor);
}

// ---------- computadores da loja ----------

/**
 * POST /devices — o programa do Windows liga este computador à loja (a dona, com a senha de novo). Pode já trazer chips
 * para ele (a mudança segue o caminho normal: o servidor entrega a sessão quando o computador pedir).
 */
export async function registerDevice(d: Deps, actor: Actor, i: { name?: string; password: string; version?: string; platform?: string; chips?: string[] }) {
  const tenantId = tenantOf(actor);
  const user = d.repos.users.get(actor.userId);
  // o computador vai receber sessões do WhatsApp da loja: um token de acesso vazado não basta
  await authenticate(d, user?.email ?? '', i.password, actor.ip);
  if (d.repos.devices.listByTenant(tenantId).length >= MAX_DEVICES) throw new DomainError('CONFLICT', `Até ${MAX_DEVICES} computadores por loja: desligue um que não usa mais`);
  const token = DEVICE_PREFIX + randomBytes(32).toString('base64url');
  const dev: E.Device = { id: d.ids.next('dev'), tenantId, name: cleanName(i.name, 60) || 'Computador da loja', tokenHash: hashToken(token), platform: cleanName(i.platform, 20) || 'windows',
    version: cleanName(i.version, 20) || null, ip: maskIp(actor.ip), createdBy: actor.userId, createdAt: d.clock.now(), lastSeenAt: d.clock.now(), revokedAt: null };
  d.repos.devices.insert(dev);
  for (const chip of [...new Set(i.chips ?? [])].slice(0, MAX_CHIPS)) placeChip(d, actor, chip, dev.id);
  audit(d, actor, 'device.registered', dev.id, { chips: i.chips?.length ?? 0 });
  return { id: dev.id, name: dev.name, token, store: d.repos.tenants.get(tenantId)?.name ?? null };
}

/** PATCH /devices/:id — nome do computador. */
export function renameDevice(d: Deps, actor: Actor, id: string, name: string) {
  const tenantId = tenantOf(actor);
  const dev = deviceOfTenant(d, tenantId, id);
  const n = cleanName(name, 60);
  if (!n) throw invalid('Dê um nome ao computador');
  d.repos.devices.rename(dev.id, n);
  audit(d, actor, 'device.renamed', dev.id);
  return listChips(d, actor);
}

/** Tira o computador da loja. Chips que ainda estavam nele voltam para o servidor (sem a sessão: QR de novo). */
function dropDevice(d: Deps, dev: E.Device) {
  const now = d.clock.now();
  d.repos.devices.revoke(dev.id, now);
  for (const c of d.repos.instances.listByTenant(dev.tenantId)) {
    if (c.moveTo === dev.id) d.repos.instances.setPlacement(c.id, { moveTo: null });
    if (c.deviceId === dev.id) {
      d.repos.instances.setMode(c.id, 'server');
      d.repos.instances.setPlacement(c.id, { deviceId: null, moveTo: null, handoffEnc: null });
      d.repos.instances.upsert({ ...d.repos.instances.get(c.id)!, status: 'disconnected', statusSince: now, qr: null });
      publishChip(d, c);
    }
  }
}

/** DELETE /devices/:id?force=1 — desliga o computador da loja (com chips nele, só forçando). */
export function revokeDevice(d: Deps, actor: Actor, id: string, force: boolean) {
  const tenantId = tenantOf(actor);
  const dev = deviceOfTenant(d, tenantId, id);
  const holding = d.repos.instances.listByTenant(tenantId).filter((c) => c.deviceId === dev.id);
  if (holding.length && !force) throw new DomainError('CONFLICT', `${dev.name} ainda roda ${holding.length === 1 ? '1 chip' : `${holding.length} chips`}: mude ${holding.length === 1 ? 'o chip' : 'os chips'} de lugar antes, ou desligue assim mesmo (vai precisar ler o QR de novo)`, { chips: holding.map((c) => c.id) });
  dropDevice(d, dev);
  audit(d, actor, 'device.revoked', dev.id, { forced: holding.length > 0 });
  return listChips(d, actor);
}

/**
 * GET /bridge/device — o programa pergunta o que rodar: os chips dele (com o pedido de entregar, se a dona mudou o
 * chip de lugar) e os que estão vindo para ele (com o aviso de que já pode receber).
 */
export function deviceState(d: Deps, dev: E.Device, ip: string | null, version?: string | null) {
  d.repos.devices.touch(dev.id, { at: d.clock.now(), ip: maskIp(ip), version: version ? cleanName(version, 20) : null });
  const all = d.repos.instances.listByTenant(dev.tenantId);
  const mine = all.filter((c) => c.deviceId === dev.id || c.moveTo === dev.id);
  return {
    device: { id: dev.id, name: dev.name },
    store: { id: dev.tenantId, name: d.repos.tenants.get(dev.tenantId)?.name ?? null },
    chips: mine.map((c) => {
      const here = c.deviceId === dev.id && c.mode === 'browser';
      const n = all.findIndex((x) => x.id === c.id);
      return {
        id: c.id, label: defaultLabel(c, n), number: c.number ? formatIntl(c.number) : null, primary: n === 0,
        // rodar aqui (conectar), entregar para outro lugar, ou receber (quando quem está com a sessão já soltou)
        run: here && !c.moveTo,
        release: here && c.moveTo && c.moveTo !== dev.id ? (c.moveTo === 'server' ? 'server' : 'device') : null,
        take: c.moveTo === dev.id && (!c.deviceId || c.mode === 'server'),
        waiting: c.moveTo === dev.id && !!c.deviceId && c.deviceId !== dev.id && c.mode === 'browser',
      };
    }),
  };
}

/**
 * POST /bridge/take (x-rf-chip) — o computador recebe o chip que a dona colocou nele: a sessão sai do servidor (cofre)
 * ou do computador anterior (guardada cifrada no caminho). Sem sessão em lugar nenhum, o programa mostra o QR.
 * Pode ser repetido enquanto o computador não conecta (a entrega falhou no meio): devolve a mesma sessão.
 */
export async function deviceTake(d: Deps, dev: E.Device, chipId: string) {
  return alone(d, dev.tenantId, async () => {
    const inst = d.repos.instances.get(String(chipId ?? '').slice(0, 60));
    if (!inst || inst.tenantId !== dev.tenantId) throw new DomainError('NOT_FOUND', 'Chip não encontrado');
    const retry = inst.deviceId === dev.id && inst.mode === 'browser' && !inst.moveTo;
    if (!retry && inst.moveTo !== dev.id) throw new DomainError('CONFLICT', 'Este chip não foi colocado neste computador');
    if (!retry && inst.deviceId && inst.deviceId !== dev.id && inst.mode === 'browser') throw new DomainError('CONFLICT', 'O chip ainda está no outro computador: espere ele entregar');
    let session: unknown = null;
    if (inst.handoffEnc) session = JSON.parse(d.cipher.decrypt(inst.handoffEnc));
    else if (inst.mode === 'server' && inst.tokenEnc && d.sessionVault) session = await d.sessionVault.release(inst.instanceName);
    else if (retry && inst.tokenEnc && d.sessionVault) session = await d.sessionVault.release(inst.instanceName);
    // só depois da entrega o servidor deixa de atender por este chip
    d.repos.instances.setMode(inst.id, 'browser');
    d.repos.instances.setConnector(inst.id, { hash: null });
    d.repos.instances.setPlacement(inst.id, { deviceId: dev.id, moveTo: null });
    if (!retry) {
      d.repos.instances.upsert({ ...d.repos.instances.get(inst.id)!, status: 'disconnected', statusSince: d.clock.now(), qr: null });
      forgetDelivered(d, inst.id);
    }
    audit(d, null, 'whatsapp.chip.taken', inst.id, { device: dev.id, session: !!session, retry }, dev.tenantId);
    publishChip(d, inst);
    return { chip: inst.id, number: inst.number ? formatIntl(inst.number) : null, session };
  });
}

/** O computador conectou o chip recebido: some a cópia guardada no caminho (a do cofre sai pelo confirmDelivered). */
export function deviceConnected(d: Deps, auth: BridgeAuth) {
  if (auth.device && auth.inst.handoffEnc) d.repos.instances.setPlacement(auth.inst.id, { handoffEnc: null });
}

/** POST /bridge/upgrade — o programa antigo (código rfc_) vira um computador cadastrado, com o mesmo chip. */
export function upgradeConnector(d: Deps, authorization: string | undefined, body: any, ip: string | null) {
  const inst = connectorInstance(d, authorization);
  if (inst.mode !== 'browser') throw new DomainError('CONFLICT', 'A loja está usando o WhatsApp no servidor');
  const token = DEVICE_PREFIX + randomBytes(32).toString('base64url');
  const dev: E.Device = { id: d.ids.next('dev'), tenantId: inst.tenantId, name: cleanName(body?.name, 60) || 'Computador da loja', tokenHash: hashToken(token), platform: 'windows',
    version: cleanName(body?.version, 20) || null, ip: maskIp(ip), createdBy: null, createdAt: d.clock.now(), lastSeenAt: d.clock.now(), revokedAt: null };
  d.uow.transaction(() => {
    d.repos.devices.insert(dev);
    d.repos.instances.setPlacement(inst.id, { deviceId: dev.id, moveTo: null });
    d.repos.instances.setConnector(inst.id, { hash: null });
  });
  audit(d, null, 'device.upgraded', dev.id, { chip: inst.id }, inst.tenantId);
  publishChip(d, inst);
  const n = d.repos.instances.listByTenant(inst.tenantId).findIndex((x) => x.id === inst.id);
  return { token, device: { id: dev.id, name: dev.name }, chip: { id: inst.id, label: defaultLabel(inst, n) }, store: d.repos.tenants.get(inst.tenantId)?.name ?? null };
}

/** POST /bridge/device/leave — o programa se desliga da loja (os chips que sobraram nele voltam para o servidor). */
export function deviceLeave(d: Deps, dev: E.Device) {
  dropDevice(d, dev);
  audit(d, null, 'device.left', dev.id, {}, dev.tenantId);
  return { ok: true };
}

/** Nome do chip/computador para mensagens (e para a dona achar na lista). */
export function deviceName(d: Deps, id: string) { return requireFound(d.repos.devices.get(id), 'Computador').name; }
