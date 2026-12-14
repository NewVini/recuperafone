import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import type * as E from '../../domain/entities';
import type { ConversationScope } from '../../ports';
import { DomainError } from '../../domain/errors';

/**
 * Quem enxerga cada conversa (várias pessoas na mesma conta da loja):
 * - a dona (e quem tem "vê tudo") enxerga todas;
 * - um atendente enxerga as conversas dele e as que estão com a IA ou aguardando alguém, nas filas e chips que atende;
 * - quando alguém puxa a conversa para si, ela some para os outros atendentes (a dona continua vendo).
 */
export const ALL_PERMS: E.UserPerms = { queues: null, chips: null, seeAll: false };

export function permsOf(u: E.User | null | undefined): E.UserPerms { return u?.perms ?? ALL_PERMS; }

/** Escopo das listas para quem está logado (null = vê tudo). */
export function scopeFor(d: Deps, actor: Actor): ConversationScope | null {
  if (actor.role !== 'agent') return null;
  const u = d.repos.users.get(actor.userId);
  const p = permsOf(u);
  if (p.seeAll) return null;
  return { userId: actor.userId, queues: p.queues, chips: p.chips };
}

/** A conversa está ao alcance desta pessoa? */
export function canSee(scope: ConversationScope | null, c: E.Conversation): boolean {
  if (!scope) return true;
  if (c.assignedTo === scope.userId) return true;
  if (c.assignedTo !== 'ai' && c.assignedTo !== 'waiting') return false;
  if (scope.queues && !(c.queueKey && scope.queues.includes(c.queueKey))) return false;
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
export function attends(u: E.User, c: Pick<E.Conversation, 'queueKey' | 'instanceId'>): boolean {
  const p = permsOf(u);
  if (p.queues && !(c.queueKey && p.queues.includes(c.queueKey))) return false;
  if (p.chips && !(c.instanceId && p.chips.includes(c.instanceId))) return false;
  return true;
}

/** Contas ativas da loja (desativadas não recebem conversas nem entram). */
export function activeMembers(d: Deps, tenantId: string): E.User[] {
  return d.repos.users.listByTenant(tenantId).filter((u) => !u.disabledAt && (u.role === 'owner' || u.role === 'agent'));
}
