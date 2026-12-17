import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import type * as E from '../../domain/entities';
import type { ConversationScope } from '../../ports';
import { DomainError } from '../../domain/errors';

/**
 * Quem enxerga cada conversa (várias pessoas na mesma conta da loja):
 * - toda pessoa (dona ou atendente) só enxerga as conversas dos chips que ela atende (chip vinculado ao e-mail pela
 *   dona em "Chips do WhatsApp" + o que ela puxou/recebeu por transferência);
 * - transferir uma conversa (ou quem assume uma conversa da IA) muda o `assignedTo` e por isso atravessa o filtro:
 *   ela passa a aparecer pra pessoa pra quem foi atribuída, mesmo que seja de outro chip;
 * - agent com `seeAll` continua vendo tudo, para supervisão;
 * - o único "vê tudo" sem truque é o admin da plataforma (role = platform_admin).
 */
export const ALL_PERMS: E.UserPerms = { queues: null, chips: null, seeAll: false };

export function permsOf(u: E.User | null | undefined): E.UserPerms { return u?.perms ?? ALL_PERMS; }

/** Chips que este usuário atende (dono registrado + permissão manual do agent; a dona herda os sem dono). */
export function chipsOf(d: Deps, actor: Actor): string[] {
  const tenantId = actor.tenantId;
  if (!tenantId) return [];
  const all = d.repos.instances.listByTenant(tenantId);
  const owned = all.filter((i) => i.ownerUserId === actor.userId).map((i) => i.id);
  const u = d.repos.users.get(actor.userId);
  const extra = (u?.perms?.chips ?? []).filter((id) => !owned.includes(id));
  const base = [...owned, ...extra];
  // A dona ainda pega o que não foi atribuído a ninguém, pra nenhum chip da loja ficar sem gente vendo.
  if (actor.role === 'owner') {
    const orphans = all.filter((i) => !i.ownerUserId).map((i) => i.id).filter((id) => !base.includes(id));
    return [...base, ...orphans];
  }
  return base;
}

/** Escopo das listas para quem está logado (null = vê tudo). */
export function scopeFor(d: Deps, actor: Actor): ConversationScope | null {
  if (actor.role === 'platform_admin') return null;
  const u = d.repos.users.get(actor.userId);
  const p = permsOf(u);
  if (actor.role === 'agent' && p.seeAll) return null;
  const chips = chipsOf(d, actor);
  // dona não precisa de queues: só agent restringe por fila
  const queues = actor.role === 'agent' ? p.queues : null;
  return { userId: actor.userId, queues, chips };
}

/** A conversa está ao alcance desta pessoa? */
export function canSee(scope: ConversationScope | null, c: E.Conversation): boolean {
  if (!scope) return true;
  // puxou/recebeu a conversa: sempre vê, independente do chip
  if (c.assignedTo === scope.userId) return true;
  if (c.assignedTo !== 'ai' && c.assignedTo !== 'waiting') return false;
  if (scope.queues && !(c.queueKey && scope.queues.includes(c.queueKey))) return false;
  // se a pessoa é dona ou atende algum chip, a conversa precisa estar em um deles; sem chip configurado, não vê nada
  if (scope.chips && !(c.instanceId && scope.chips.includes(c.instanceId))) return false;
  return true;
}

/** Conversa que a pessoa pode abrir; fora do alcance é "não encontrada" (não revela que existe). */
export function requireConversation(d: Deps, actor: Actor, id: string): E.Conversation {
  const c = d.repos.conversations.get(tenantOf(actor), id);
  if (!c || !canSee(scopeFor(d, actor), c)) throw new DomainError('NOT_FOUND', 'Conversa não encontrada');
  return c;
}

/** Cliente (lead) que a pessoa pode abrir: precisa ter alguma conversa ao alcance dela. */
export function requireCustomerAccess(d: Deps, actor: Actor, customerId: string) {
  const scope = scopeFor(d, actor);
  if (!scope) return;
  const convs = d.repos.conversations.byCustomer(tenantOf(actor), customerId);
  if (!convs.some((c) => canSee(scope, c))) throw new DomainError('NOT_FOUND', 'Cliente não encontrado');
}

/** A pessoa atende esta fila e este chip? (para distribuir conversas) */
export function attends(d: Deps, u: E.User, c: Pick<E.Conversation, 'queueKey' | 'instanceId'>): boolean {
  const p = permsOf(u);
  if (u.role === 'agent' && p.queues && !(c.queueKey && p.queues.includes(c.queueKey))) return false;
  const allowed = new Set(chipsOf(d, { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name, ip: null } as Actor));
  return !!c.instanceId && allowed.has(c.instanceId);
}

/** Contas ativas da loja (desativadas não recebem conversas nem entram). */
export function activeMembers(d: Deps, tenantId: string): E.User[] {
  return d.repos.users.listByTenant(tenantId).filter((u) => !u.disabledAt && (u.role === 'owner' || u.role === 'agent'));
}
