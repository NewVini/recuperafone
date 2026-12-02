import type { Deps, Actor } from '../shared';
import { tenantOf, monthStart } from '../shared';
import type * as E from '../../domain/entities';
import { FIELD_LABELS, OP_LABELS, ACTION_LABELS } from '../../domain/queueRules';

export function queueDto(q: E.Queue, count: number) {
  return {
    id: q.id, key: q.key, name: q.name, color: q.color, summary: q.summary, position: q.position, active: q.active, marksRecovery: q.marksRecovery, isDefault: !!q.isDefault, detail: q.detail ?? q.summary, count,
    conditions: q.conditions.map((c) => ({ ...c, fieldLabel: FIELD_LABELS[c.field], opLabel: OP_LABELS[c.op] })),
    steps: q.steps.map((s) => ({ ...s, actionLabel: ACTION_LABELS[s.action] })),
  };
}

/** GET /queues — filas em ordem de prioridade, com quantos clientes passaram por cada uma no mês (jornada). */
export function listQueues(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const counts = d.repos.queues.journeyCounts(tenantId, monthStart(d));
  return {
    items: d.repos.queues.list(tenantId).map((q) => queueDto(q, counts[q.key] ?? 0)),
    catalog: { fields: FIELD_LABELS, ops: OP_LABELS, actions: ACTION_LABELS },
  };
}
