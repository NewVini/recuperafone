import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError, invalid } from '../../domain/errors';
import { passwordPolicyError } from '../../domain/password';
import { initials } from '../../domain/phone';
import { addMessage } from '../conversations/ops';
import { permsOf } from './access';

/**
 * Equipe da loja: a dona cria as contas (e-mail e senha) de quem atende, escolhe as filas e os chips de cada pessoa e se
 * ela vê também as conversas dos outros. Todo mundo entra no mesmo painel com a própria conta.
 */
const ONLINE_MS = 15 * 60_000;
const ROLE_LABEL: Record<string, string> = { owner: 'Dona da loja', agent: 'Atendente' };

function memberDto(d: Deps, u: E.User, open: number, me: string) {
  const p = permsOf(u);
  return {
    id: u.id, name: u.name, initials: initials(u.name), email: u.email, role: u.role, roleLabel: u.title ?? ROLE_LABEL[u.role] ?? u.role,
    active: !u.disabledAt, me: u.id === me, online: !u.disabledAt && !!u.lastSeenAt && d.clock.now() - u.lastSeenAt < ONLINE_MS, lastSeenAt: u.lastSeenAt ?? null,
    perms: u.role === 'owner' ? { queues: null, chips: null, seeAll: true } : p,
    open, conversations: u.monthConversations ?? 0, sales: u.monthSales ?? 0,
  };
}

/** GET /team — pessoas da loja, o que cada uma atende e as opções (filas do fluxo e chips) para o editor. */
export function getTeam(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const open = d.repos.conversations.allOpen(tenantId);
  const users = d.repos.users.listByTenant(tenantId).filter((u) => u.role === 'owner' || u.role === 'agent');
  return {
    members: users.map((u) => memberDto(d, u, open.filter((c) => c.assignedTo === u.id).length, actor.userId)),
    queues: d.repos.queues.list(tenantId).filter((q) => q.active).sort((a, b) => a.position - b.position).map((q) => ({ key: q.key, name: q.name, color: q.color, handoff: q.handoff ?? 'auto' })),
    chips: d.repos.instances.listByTenant(tenantId).map((i, n) => ({ id: i.id, label: i.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`), number: i.number })),
    waiting: open.filter((c) => c.assignedTo === 'waiting').length,
    invites: d.repos.settings.invites(tenantId).filter((i) => !i.acceptedAt).map((i) => ({ id: i.id, email: i.email, role: i.role })),
  };
}

function cleanPerms(d: Deps, tenantId: string, p: Partial<E.UserPerms> | undefined, base: E.UserPerms): E.UserPerms {
  const out: E.UserPerms = { ...base };
  if (!p) return out;
  if (p.queues !== undefined) {
    if (p.queues === null) out.queues = null;
    else {
      const known = new Set(d.repos.queues.list(tenantId).map((q) => q.key));
      const list = [...new Set(p.queues)].filter((k) => known.has(k));
      if (list.length !== new Set(p.queues).size) throw invalid('Fila desconhecida: atualize a página e escolha de novo');
      out.queues = list;
    }
  }
  if (p.chips !== undefined) {
    if (p.chips === null) out.chips = null;
    else {
      const known = new Set(d.repos.instances.listByTenant(tenantId).map((i) => i.id));
      const list = [...new Set(p.chips)].filter((k) => known.has(k));
      if (list.length !== new Set(p.chips).size) throw invalid('Chip desconhecido: atualize a página e escolha de novo');
      out.chips = list;
    }
  }
  if (p.seeAll !== undefined) out.seeAll = !!p.seeAll;
  return out;
}

/** POST /team/members — a dona cria a conta de quem atende (a pessoa entra com esse e-mail e senha). */
export async function createMember(d: Deps, actor: Actor, i: { name: string; email: string; password: string; role?: string; perms?: Partial<E.UserPerms> }) {
  const tenantId = tenantOf(actor);
  const name = String(i.name ?? '').trim().replace(/\s+/g, ' ');
  if (!name || name.length > 80) throw invalid('Nome de 1 a 80 letras');
  const email = String(i.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw invalid('E-mail inválido');
  const pwErr = passwordPolicyError(String(i.password ?? ''));
  if (pwErr) throw invalid(pwErr);
  if (d.repos.users.getByEmail(email)) throw new DomainError('CONFLICT', 'Este e-mail já tem conta no Recuperafone');
  if (d.repos.users.listByTenant(tenantId).filter((u) => !u.disabledAt).length >= 50) throw new DomainError('CONFLICT', 'Limite de 50 pessoas por loja');
  const role: E.Role = i.role === 'owner' ? 'owner' : 'agent';
  const passwordHash = await d.hasher.hash(String(i.password));
  const owner = d.repos.users.get(actor.userId);
  const u: E.User = {
    id: d.ids.next('u'), tenantId, name, email, phone: null, role, passwordHash,
    prefs: { theme: owner?.prefs.theme ?? 'escuro', notifications: { ...(owner?.prefs.notifications ?? {}) } },
    failedLogins: 0, lockedUntil: null, createdAt: d.clock.now(), title: null, lastSeenAt: null, monthConversations: 0, monthSales: 0,
    perms: role === 'owner' ? { queues: null, chips: null, seeAll: true } : cleanPerms(d, tenantId, i.perms, { queues: null, chips: null, seeAll: false }),
  };
  // o e-mail pode ter um convite antigo (antes das contas criadas pela dona): fica aceito
  d.uow.transaction(() => {
    d.repos.users.insert(u);
    for (const inv of d.repos.settings.invites(tenantId)) if (!inv.acceptedAt && inv.email === email) d.repos.settings.acceptInvite(inv.id, d.clock.now());
  });
  audit(d, actor, 'team.member.created', u.id, { role });
  return memberDto(d, u, 0, actor.userId);
}

function activeOwners(d: Deps, tenantId: string) { return d.repos.users.listByTenant(tenantId).filter((u) => u.role === 'owner' && !u.disabledAt); }

/** PATCH /team/members/:id — nome, papel, filas e chips; desativar/reativar. */
export async function updateMember(d: Deps, actor: Actor, id: string, i: { name?: string; role?: string; perms?: Partial<E.UserPerms>; active?: boolean }) {
  const tenantId = tenantOf(actor);
  const u = requireFound(d.repos.users.get(id), 'Pessoa');
  if (u.tenantId !== tenantId || (u.role !== 'owner' && u.role !== 'agent')) throw new DomainError('NOT_FOUND', 'Pessoa não encontrada');
  const self = u.id === actor.userId;
  if (i.name !== undefined) {
    const name = String(i.name).trim().replace(/\s+/g, ' ');
    if (!name || name.length > 80) throw invalid('Nome de 1 a 80 letras');
    u.name = name;
  }
  let revoke = false;
  if (i.role !== undefined && i.role !== u.role) {
    if (self) throw new DomainError('FORBIDDEN', 'Você não pode mudar o seu próprio papel');
    const role: E.Role = i.role === 'owner' ? 'owner' : 'agent';
    if (u.role === 'owner' && activeOwners(d, tenantId).length <= 1) throw new DomainError('CONFLICT', 'A loja precisa de pelo menos uma dona');
    u.role = role; revoke = true;
  }
  if (i.perms !== undefined) u.perms = cleanPerms(d, tenantId, i.perms, permsOf(u));
  if (u.role === 'owner') u.perms = { queues: null, chips: null, seeAll: true };
  let disabledNow = false;
  if (i.active !== undefined && i.active === !!u.disabledAt) {
    if (self) throw new DomainError('FORBIDDEN', 'Você não pode desativar a sua própria conta');
    if (!i.active && u.role === 'owner' && activeOwners(d, tenantId).length <= 1) throw new DomainError('CONFLICT', 'A loja precisa de pelo menos uma dona');
    d.repos.security.setDisabled(u.id, i.active ? null : d.clock.now());
    u.disabledAt = i.active ? null : d.clock.now();
    revoke = revoke || !i.active; disabledNow = !i.active;
  }
  d.repos.users.update(u);
  if (revoke) d.repos.sessions.revokeUser(u.id, d.clock.now());
  // quem saiu da equipe: as conversas dela ficam aguardando outra pessoa puxar
  if (disabledNow) {
    const moved: string[] = [];
    d.uow.transaction(() => {
      for (const c of d.repos.conversations.allOpen(tenantId).filter((x) => x.assignedTo === u.id)) {
        c.assignedTo = 'waiting'; d.repos.conversations.update(c);
        addMessage(d, c, 'system', 'notice', `Aguardando atendente · ${u.name.split(' ')[0]} saiu da equipe`);
        moved.push(c.id);
      }
    });
    for (const cid of moved) d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: cid, assignedTo: 'waiting', at: d.clock.now() });
  }
  audit(d, actor, 'team.member.updated', u.id, { role: u.role, active: !u.disabledAt, perms: !!i.perms });
  const open = d.repos.conversations.allOpen(tenantId).filter((c) => c.assignedTo === u.id).length;
  return memberDto(d, d.repos.users.get(u.id)!, open, actor.userId);
}

/** POST /team/members/:id/password — a dona define uma senha nova (a pessoa sai de todos os aparelhos). */
export async function setMemberPassword(d: Deps, actor: Actor, id: string, password: string) {
  const tenantId = tenantOf(actor);
  const u = requireFound(d.repos.users.get(id), 'Pessoa');
  if (u.tenantId !== tenantId || (u.role !== 'owner' && u.role !== 'agent')) throw new DomainError('NOT_FOUND', 'Pessoa não encontrada');
  if (u.id === actor.userId) throw new DomainError('FORBIDDEN', 'Para trocar a sua senha, use Minha conta');
  const err = passwordPolicyError(String(password ?? ''));
  if (err) throw invalid(err);
  u.passwordHash = await d.hasher.hash(password);
  u.failedLogins = 0; u.lockedUntil = null;
  d.repos.users.update(u);
  d.repos.sessions.revokeUser(u.id, d.clock.now());
  audit(d, actor, 'team.member.password', u.id);
  return { ok: true };
}
