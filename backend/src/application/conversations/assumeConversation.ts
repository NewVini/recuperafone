import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { addMessage } from './ops';
import { requireConversation } from '../team/access';

/**
 * POST /conversations/:id/assume — a pessoa puxa a conversa para si: a IA para de responder, os follow-ups são
 * cancelados e a conversa some para os outros atendentes (a dona continua vendo).
 * Atendente só puxa o que está com a IA ou aguardando; tirar de outra pessoa é com a dona (ou transferindo).
 */
export function assumeConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  return d.uow.transaction(() => {
    const c = requireConversation(d, actor, id);
    if (c.assignedTo === actor.userId) return { id, assignedTo: c.assignedTo, aiActive: false };
    if (actor.role === 'agent' && c.assignedTo !== 'ai' && c.assignedTo !== 'waiting') {
      const who = d.repos.users.get(c.assignedTo)?.name.split(' ')[0] ?? 'outra pessoa';
      throw new DomainError('CONFLICT', `${who} já está atendendo esta conversa`);
    }
    c.assignedTo = actor.userId; c.statusNote = null;
    d.repos.conversations.update(c);
    d.repos.jobs.cancelForConversation(tenantId, id);
    addMessage(d, c, 'system', 'notice', `${actor.name.split(' ')[0]} assumiu a conversa`);
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: actor.userId, at: d.clock.now(), by: actor.userId });
    audit(d, actor, 'conversation.assume', id);
    return { id, assignedTo: c.assignedTo, aiActive: false };
  });
}
