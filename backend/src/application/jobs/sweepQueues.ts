import type { Deps } from '../shared';
import { matches, usesSilence, usesTag } from '../../domain/queueRules';
import { customerFacts, enterQueue, moveForTag, sendsMessages } from '../conversations/ops';
import { TIME } from '../../domain/time';

/**
 * Varredura periódica das filas que dependem do tempo ou de etiqueta, em ordem de prioridade:
 * 1. etiqueta: a conversa com uma etiqueta que pede fila vai para ela (a de maior prioridade). Vale mais que as filas de
 *    silêncio: uma pessoa escolheu a etiqueta (ex.: "sair" → Não contatar nunca cai em "Parou no meio");
 * 2. silêncio (condição "Última resposta do cliente há mais de…"): move conversas paradas que estão com a IA.
 * Só avança no funil: não mexe em conversa recuperada nem já na fila certa; conversa espelhada do histórico do chip não
 * entra em fila que manda mensagem sozinha (follow-up para contato antigo é disparo em massa → banimento).
 */
export function sweepQueues(d: Deps, tenantId: string): { moved: { conversationId: string; queue: string }[] } {
  const active = d.repos.queues.list(tenantId).filter((q) => q.active).sort((a, b) => a.position - b.position);
  const tagQueues = active.filter(usesTag);
  const silenceQueues = active.filter((q) => usesSilence(q) && !usesTag(q));
  const moved: { conversationId: string; queue: string }[] = [];
  if (!tagQueues.length && !silenceQueues.length) return { moved };
  for (const conv of d.repos.conversations.allOpen(tenantId)) {
    if (conv.recoveryStatus === 'recovered') continue;
    const cust = d.repos.customers.get(tenantId, conv.customerId);
    if (!cust) continue;
    const facts = customerFacts(d, cust, conv);
    const byTag = tagQueues.find((q) => matches(q.conditions, facts));
    if (byTag) {
      if (byTag.key === conv.queueKey || (conv.importedAt && sendsMessages(byTag))) continue;
      d.uow.transaction(() => moveForTag(d, conv, byTag));
      moved.push({ conversationId: conv.id, queue: byTag.key });
      continue;
    }
    if (conv.assignedTo !== 'ai' || conv.importedAt) continue;
    const target = silenceQueues.find((q) => matches(q.conditions, facts));
    if (!target || target.key === conv.queueKey) continue;
    const cur = conv.queueKey ? active.find((q) => q.key === conv.queueKey) : null;
    if (cur && cur.position <= target.position && cur.marksRecovery && !target.marksRecovery && conv.recoveryStatus === 'in_recovery') continue;
    const hours = conv.lastInboundAt ? Math.floor((d.clock.now() - conv.lastInboundAt) / TIME.HOUR) : 0;
    const reason = hours >= 48 ? `Sem resposta há ${Math.floor(hours / 24)} dias` : `Sem resposta há ${hours}h`;
    d.uow.transaction(() => enterQueue(d, conv, target, { reason }));
    moved.push({ conversationId: conv.id, queue: target.key });
  }
  return { moved };
}
