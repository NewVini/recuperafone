import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { addMessage } from './ops';

/** POST /conversations/:id/assume — atendente assume; a IA para de responder e follow-ups são cancelados. */
export function assumeConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  return d.uow.transaction(() => {
    const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
    c.assignedTo = actor.userId; c.statusNote = null;
    d.repos.conversations.update(c);
    d.repos.jobs.cancelForConversation(tenantId, id);
    addMessage(d, c, 'system', 'notice', `${actor.name.split(' ')[0]} assumiu a conversa`);
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: actor.userId, at: d.clock.now() });
    audit(d, actor, 'conversation.assume', id);
    return { id, assignedTo: c.assignedTo, aiActive: false };
  });
}
