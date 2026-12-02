import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { addMessage } from './ops';

/** POST /conversations/:id/release — devolve a conversa para a IA. */
export function releaseConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  return d.uow.transaction(() => {
    const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
    c.assignedTo = 'ai'; c.statusNote = null;
    d.repos.conversations.update(c);
    addMessage(d, c, 'system', 'notice', 'Conversa devolvida para a IA');
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: 'ai', at: d.clock.now() });
    audit(d, actor, 'conversation.release', id);
    return { id, assignedTo: 'ai', aiActive: true };
  });
}
