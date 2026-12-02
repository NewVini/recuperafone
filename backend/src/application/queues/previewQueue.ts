import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound } from '../shared';
import { matches, validateQueue, type QueueCondition } from '../../domain/queueRules';
import { customerFacts } from '../conversations/ops';

/** POST /queues/:id/preview — quantos clientes se encaixam nas condições (enviadas ou salvas). */
export function previewQueue(d: Deps, actor: Actor, id: string, conditions?: QueueCondition[]) {
  const tenantId = tenantOf(actor);
  const q = requireFound(d.repos.queues.get(tenantId, id), 'Fila');
  const conds = conditions ?? q.conditions;
  validateQueue({ name: q.name, conditions: conds, steps: q.steps });
  const sample: string[] = [];
  let count = 0;
  for (const c of d.repos.customers.all(tenantId)) {
    const conv = d.repos.conversations.byCustomer(tenantId, c.id)[0] ?? null;
    if (matches(conds, customerFacts(d, c, conv))) { count++; if (sample.length < 5) sample.push(c.name); }
  }
  return { count, sample };
}
