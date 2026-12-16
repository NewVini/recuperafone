import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { invalid } from '../../domain/errors';
import { sendOutbound } from './ops';
import { messageDto } from '../presenters';
import { requireConversation } from '../team/access';
import { assumeConversation } from './assumeConversation';
import { scopeFor } from '../team/access';

/**
 * POST /conversations/:id/messages — atendente envia mensagem (intervenção).
 *
 * Se `instanceId` vier no corpo, a mensagem sai por esse chip (admin pode escolher qualquer chip da loja; agent
 * só pode sair pelos chips que ele atende). Sem instanceId, sai pelo chip do último contato do cliente.
 */
export async function sendAgentMessage(d: Deps, actor: Actor, id: string, text: string, opts: { instanceId?: string | null } = {}) {
  const tenantId = tenantOf(actor);
  let c = requireConversation(d, actor, id);
  const body = String(text ?? '').trim();
  if (!body || body.length > 4000) throw invalid('Mensagem vazia ou longa demais (máx. 4.000)');
  if (opts.instanceId) {
    const inst = d.repos.instances.get(opts.instanceId);
    if (!inst || inst.tenantId !== tenantId) throw invalid('Chip não encontrado');
    // o chip tem que estar no escopo da pessoa (dona vê tudo; atendente, só os chips que atende)
    const scope = scopeFor(d, actor);
    if (scope?.chips && !scope.chips.includes(inst.id)) throw invalid('Você não envia por este chip');
    if (c.instanceId !== inst.id) {
      c = { ...c, instanceId: inst.id };
      d.repos.conversations.update(c);
    }
  }
  // atendente que responde uma conversa da IA ou da espera passa a ser o dono dela (some para os outros)
  if (actor.role === 'agent' && (c.assignedTo === 'ai' || c.assignedTo === 'waiting')) { assumeConversation(d, actor, id); c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa'); }
  const m = await sendOutbound(d, c, body, 'agent', {}, actor.userId);
  audit(d, actor, 'conversation.message', id, { instanceId: opts.instanceId ?? null });
  return messageDto(m, d.clock.now(), d.config.tzOffsetMin, actor.name.split(' ')[0]);
}
