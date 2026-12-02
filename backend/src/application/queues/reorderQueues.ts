import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { invalid } from '../../domain/errors';

/** POST /queues/reorder {ids: [...]} — prioridade = ordem. */
export function reorderQueues(d: Deps, actor: Actor, ids: string[]) {
  const tenantId = tenantOf(actor);
  const qs = d.repos.queues.list(tenantId);
  if (!Array.isArray(ids) || ids.length !== qs.length || new Set(ids).size !== ids.length || !ids.every((id) => qs.some((q) => q.id === id))) throw invalid('Envie todas as filas da loja, sem repetir');
  d.uow.transaction(() => ids.forEach((id, idx) => { const q = qs.find((x) => x.id === id)!; d.repos.queues.update({ ...q, position: idx + 1 }); }));
  audit(d, actor, 'queue.reorder', null, { ids });
  return { ok: true };
}
