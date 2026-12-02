import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit, today } from '../shared';
import { invalid } from '../../domain/errors';
import { transition, RECOVERY_LABELS } from '../../domain/recovery';
import { addMessage } from './ops';

/** POST /conversations/:id/status — marcação manual "Em recuperação". */
export function setRecoveryStatus(d: Deps, actor: Actor, id: string, status: string) {
  const tenantId = tenantOf(actor);
  if (status !== 'in_recovery') throw invalid('Só é possível marcar manualmente como "Em recuperação"; use mark-recovered para venda.');
  const now = d.clock.now();
  const r = d.uow.transaction(() => {
    const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
    const from = c.recoveryStatus;
    c.recoveryStatus = transition(from, 'in_recovery', { everInRecovery: c.everInRecovery });
    c.everInRecovery = true; c.recoveryStartedAt = now;
    d.repos.conversations.update(c);
    const cu = d.repos.customers.get(tenantId, c.customerId)!;
    if (cu.segment !== 'rec') { cu.segment = 'emrec'; d.repos.customers.update(cu); }
    addMessage(d, c, 'system', 'notice', `Marcada como Em recuperação por ${actor.name.split(' ')[0]}`);
    d.repos.stats.bump(tenantId, today(d), { recoveryEntered: 1 });
    audit(d, actor, 'conversation.status', id, { from, to: c.recoveryStatus });
    return { from, to: c.recoveryStatus };
  });
  d.events.publish({ type: 'ConversationStatusChanged', tenantId, conversationId: id, from: r.from, to: r.to, at: now });
  return { recoveryStatus: r.to, recoveryLabel: RECOVERY_LABELS[r.to] };
}
