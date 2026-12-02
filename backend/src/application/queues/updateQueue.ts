import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { validateQueue } from '../../domain/queueRules';
import { queueDto } from './listQueues';
import type { QueueInput } from './createQueue';

/** PUT /queues/:id */
export function updateQueue(d: Deps, actor: Actor, id: string, i: Partial<QueueInput>) {
  const tenantId = tenantOf(actor);
  const q = requireFound(d.repos.queues.get(tenantId, id), 'Fila');
  const next = { ...q, name: i.name?.trim() ?? q.name, summary: i.summary ?? q.summary, detail: i.summary != null ? i.summary : q.detail, active: i.active ?? q.active, marksRecovery: i.marksRecovery ?? q.marksRecovery, conditions: i.conditions ?? q.conditions, steps: i.steps ?? q.steps };
  validateQueue(next);
  d.repos.queues.update(next);
  audit(d, actor, 'queue.update', id, { active: next.active });
  return queueDto(next, 0);
}
