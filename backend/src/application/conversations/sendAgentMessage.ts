import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { invalid } from '../../domain/errors';
import { sendOutbound } from './ops';
import { messageDto } from '../presenters';
import { requireConversation } from '../team/access';
import { assumeConversation } from './assumeConversation';

/** POST /conversations/:id/messages — atendente envia mensagem (intervenção). */
export async function sendAgentMessage(d: Deps, actor: Actor, id: string, text: string) {
  const tenantId = tenantOf(actor);
  let c = requireConversation(d, actor, id);
  const body = String(text ?? '').trim();
  if (!body || body.length > 4000) throw invalid('Mensagem vazia ou longa demais (máx. 4.000)');
  // atendente que responde uma conversa da IA ou da espera passa a ser o dono dela (some para os outros)
  if (actor.role === 'agent' && (c.assignedTo === 'ai' || c.assignedTo === 'waiting')) { assumeConversation(d, actor, id); c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa'); }
  const m = await sendOutbound(d, c, body, 'agent', {}, actor.userId);
  audit(d, actor, 'conversation.message', id);
  return messageDto(m, d.clock.now(), d.config.tzOffsetMin, actor.name.split(' ')[0]);
}
