import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import type * as E from '../../domain/entities';
import { initials } from '../../domain/phone';
import { ddmmyyyy } from '../../domain/time';

/** "última sincronização há 3 s" — último evento (webhook) recebido da Evolution API para este chip. */
function syncLabel(at: number | null, now: number) {
  if (!at) return 'aguardando sincronização';
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 60) return `última sincronização há ${s} s`;
  if (s < 3600) return `última sincronização há ${Math.floor(s / 60)} min`;
  return `última sincronização há ${Math.floor(s / 3600)} h`;
}

/** GET /settings — horário, notificações, recuperação, equipe resumida. */
export function getSettings(d: Deps, actor: Actor) {
  const t = requireFound(d.repos.tenants.get(tenantOf(actor)), 'Loja');
  const inst = d.repos.instances.getByTenant(t.id);
  const since = inst ? ddmmyyyy(inst.statusSince, d.config.tzOffsetMin) : null;
  return { storeName: t.name, city: t.city, cnpj: t.cnpj, ...t.settings, chip: inst ? { status: inst.status, number: inst.number, mode: inst.mode ?? 'server' } : { status: 'disconnected', number: null, mode: 'server' }, chipSince: inst ? (inst.status === 'connected' ? `Conectado desde ${since} · ${inst.mode === 'browser' ? 'pela internet da loja' : syncLabel(inst.lastSyncAt ?? null, d.clock.now())}` : `Desconectado desde ${since}`) : 'Nenhum chip conectado' };
}

const RANGE = /^([01]\d|2[0-3]):[0-5]\d às ([01]\d|2[0-3]):[0-5]\d$|^Fechado$/;
/** PUT /settings */
export function updateSettings(d: Deps, actor: Actor, patch: Partial<E.TenantSettings> & { storeName?: string }) {
  const t = requireFound(d.repos.tenants.get(tenantOf(actor)), 'Loja');
  const s = structuredClone(t.settings);
  if (patch.hours) {
    if (patch.hours.weekdays !== undefined && !RANGE.test(patch.hours.weekdays)) throw invalid('Horário de segunda a sexta inválido (ex.: 08:00 às 20:00)');
    if (patch.hours.saturday !== undefined && !RANGE.test(patch.hours.saturday)) throw invalid('Horário de sábado inválido (ex.: 09:00 às 14:00)');
    if (patch.hours.outOfHours !== undefined && !['normal', 'agenda', 'silencio'].includes(patch.hours.outOfHours)) throw invalid('Opção de fora do horário inválida');
    s.hours = { ...s.hours, ...patch.hours };
  }
  if (patch.notifications) for (const [k, v] of Object.entries(patch.notifications)) if (typeof v === 'boolean' && k.length < 30) s.notifications[k] = v;
  if (patch.recovery) {
    const r = patch.recovery;
    if (r.firstFollowupHours !== undefined && ![6, 24, 48].includes(r.firstFollowupHours)) throw invalid('1º follow-up deve ser 6, 24 ou 48 horas');
    if (r.maxAttempts !== undefined && ![2, 3, 5].includes(r.maxAttempts)) throw invalid('Máximo de tentativas deve ser 2, 3 ou 5');
    s.recovery = { ...s.recovery, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) };
  }
  const name = patch.storeName?.trim();
  if (name !== undefined && (!name || name.length > 80)) throw invalid('Nome da loja inválido');
  d.repos.tenants.update({ ...t, name: name ?? t.name, settings: s });
  audit(d, actor, 'settings.update', t.id);
  return getSettings(d, actor);
}

export function listQuickReplies(d: Deps, actor: Actor) { return { items: d.repos.settings.quickReplies(tenantOf(actor)) }; }
export function addQuickReply(d: Deps, actor: Actor, i: { shortcut: string; text: string }) {
  const tenantId = tenantOf(actor);
  const shortcut = String(i.shortcut ?? '').trim().replace(/^\/?/, '/');
  if (!/^\/[\p{L}\p{N}_-]{1,30}$/u.test(shortcut)) throw invalid('Atalho inválido (ex.: /pix)');
  const text = String(i.text ?? '').trim();
  if (!text || text.length > 1000) throw invalid('Texto da resposta inválido');
  if (d.repos.settings.quickReplies(tenantId).some((q) => q.shortcut === shortcut)) throw new DomainError('CONFLICT', 'Atalho já existe');
  const q = { id: d.ids.next('qr'), tenantId, shortcut, text };
  d.repos.settings.addQuickReply(q);
  return q;
}

/** GET /team — membros e convites. */
export function listTeam(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  return {
    members: d.repos.users.listByTenant(tenantId).map((u) => ({ id: u.id, name: u.name, initials: initials(u.name), email: u.email, role: u.role, roleLabel: u.title ?? (u.role === 'owner' ? 'Proprietária' : 'Atendente'), conversations: u.monthConversations ?? 0, sales: u.monthSales ?? 0, online: !!u.lastSeenAt && d.clock.now() - u.lastSeenAt < 15 * 60_000 })),
    invites: d.repos.settings.invites(tenantId).filter((i) => !i.acceptedAt).map((i) => ({ id: i.id, email: i.email, role: i.role })),
  };
}
/** POST /team — convite (só dona). */
export function inviteMember(d: Deps, actor: Actor, i: { email: string; role?: string }) {
  const tenantId = tenantOf(actor);
  const email = String(i.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalid('E-mail inválido');
  const role = i.role === 'owner' ? 'owner' : 'agent';
  if (d.repos.users.getByEmail(email)) throw new DomainError('CONFLICT', 'Este e-mail já tem conta');
  const inv = { id: d.ids.next('inv'), tenantId, email, role: role as E.Role, createdAt: d.clock.now(), acceptedAt: null };
  d.repos.settings.addInvite(inv);
  audit(d, actor, 'team.invite', inv.id, { role });
  return { id: inv.id, email, role };
}

/** PUT /me/preferences — tema e notificações do usuário. */
export function updatePreferences(d: Deps, actor: Actor, p: { theme?: string; notifications?: Record<string, boolean>; name?: string; phone?: string }) {
  const u = requireFound(d.repos.users.get(actor.userId), 'Usuário');
  if (p.theme !== undefined) { if (p.theme !== 'escuro' && p.theme !== 'claro') throw invalid('Tema inválido'); u.prefs.theme = p.theme; }
  if (p.notifications) for (const [k, v] of Object.entries(p.notifications)) if (typeof v === 'boolean' && k.length < 30) u.prefs.notifications[k] = v;
  if (p.name !== undefined) { if (!p.name.trim() || p.name.length > 80) throw invalid('Nome inválido'); u.name = p.name.trim(); }
  d.repos.users.update(u);
  return { theme: u.prefs.theme, notifications: u.prefs.notifications, name: u.name };
}

/** POST /me/release-seen — usuário fechou o modal "O que há de novo" na versão atual. */
export function markReleaseSeen(d: Deps, actor: Actor, version: string) {
  const u = requireFound(d.repos.users.get(actor.userId), 'Usuário');
  const v = String(version ?? '').trim().slice(0, 20);
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw invalid('Versão inválida');
  (u.prefs as any).releaseSeen = v;
  d.repos.users.update(u);
  return { releaseSeen: v };
}

/** PUT /me/password */
export async function changePassword(d: Deps, actor: Actor, current: string, next: string) {
  const { passwordPolicyError } = await import('../../domain/password');
  const u = requireFound(d.repos.users.get(actor.userId), 'Usuário');
  if (!(await d.hasher.verify(String(current ?? ''), u.passwordHash))) throw new DomainError('UNAUTHORIZED', 'Senha atual incorreta');
  const err = passwordPolicyError(next); if (err) throw invalid(err);
  u.passwordHash = await d.hasher.hash(next);
  d.repos.users.update(u);
  d.repos.sessions.revokeUser(u.id, d.clock.now());
  audit(d, actor, 'auth.password.change', u.id);
  return { ok: true };
}
