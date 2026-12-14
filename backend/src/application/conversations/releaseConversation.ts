import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { addMessage } from './ops';
import { requireConversation } from '../team/access';

/** POST /conversations/:id/release — devolve a conversa para a IA (quem está atendendo, ou a dona). */
export function releaseConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  return d.uow.transaction(() => {
    const c = requireConversation(d, actor, id);
    if (actor.role === 'agent' && c.assignedTo !== actor.userId && c.assignedTo !== 'waiting') throw new DomainError('FORBIDDEN', 'Só quem está atendendo pode devolver a conversa para a IA');
    c.assignedTo = 'ai'; c.statusNote = null;
    d.repos.conversations.update(c);
    addMessage(d, c, 'system', 'notice', 'Conversa devolvida para a IA');
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: 'ai', at: d.clock.now(), by: actor.userId });
    audit(d, actor, 'conversation.release', id);
    return { id, assignedTo: 'ai', aiActive: true };
  });
}
