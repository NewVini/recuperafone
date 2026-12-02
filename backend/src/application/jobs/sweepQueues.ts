import type { Deps } from '../shared';
import { matches } from '../../domain/queueRules';
import { customerFacts, enterQueue } from '../conversations/ops';
import { TIME } from '../../domain/time';

/**
 * Varredura periódica: move conversas paradas para filas "de silêncio" (condição "Última resposta do cliente há mais de…"),
 * em ordem de prioridade. Só avança no funil: não mexe em conversa recuperada, com atendente ou já nessa fila.
 */
export function sweepQueues(d: Deps, tenantId: string): { moved: { conversationId: string; queue: string }[] } {
  const queues = d.repos.queues.list(tenantId).filter((q) => q.active && q.conditions.some((c) => c.field === 'last_customer_reply' && c.op === 'more_than_ago'));
  const moved: { conversationId: string; queue: string }[] = [];
  for (const conv of d.repos.conversations.allOpen(tenantId)) {
    if (conv.recoveryStatus === 'recovered' || conv.assignedTo !== 'ai') continue;
    // conversa espelhada do WhatsApp (histórico do chip): follow-up para contato antigo é disparo em massa → banimento
    if (conv.importedAt) continue;
    const cust = d.repos.customers.get(tenantId, conv.customerId);
    if (!cust) continue;
    const facts = customerFacts(d, cust, conv);
    const target = queues.find((q) => matches(q.conditions, facts));
    if (!target || target.key === conv.queueKey) continue;
    const cur = conv.queueKey ? queues.find((q) => q.key === conv.queueKey) : null;
    if (cur && cur.position <= target.position && cur.marksRecovery && !target.marksRecovery && conv.recoveryStatus === 'in_recovery') continue;
    const hours = conv.lastInboundAt ? Math.floor((d.clock.now() - conv.lastInboundAt) / TIME.HOUR) : 0;
    const reason = hours >= 48 ? `Sem resposta há ${Math.floor(hours / 24)} dias` : `Sem resposta há ${hours}h`;
    d.uow.transaction(() => enterQueue(d, conv, target, { reason }));
    moved.push({ conversationId: conv.id, queue: target.key });
  }
  return { moved };
}
