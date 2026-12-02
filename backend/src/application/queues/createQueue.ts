import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { validateQueue, type QueueCondition, type QueueStep } from '../../domain/queueRules';
import { queueDto } from './listQueues';

export interface QueueInput { name: string; color?: string; summary?: string; active?: boolean; marksRecovery?: boolean; conditions: QueueCondition[]; steps: QueueStep[] }
const COLORS = ['var(--act)', 'var(--bl)', 'var(--or)', 'var(--mu)', 'var(--rd)'];

/** POST /queues */
export function createQueue(d: Deps, actor: Actor, i: QueueInput) {
  const tenantId = tenantOf(actor);
  validateQueue(i);
  const key = i.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'fila';
  if (d.repos.queues.getByKey(tenantId, key)) throw new DomainError('CONFLICT', 'Já existe uma fila com esse nome');
  const pos = d.repos.queues.list(tenantId).length + 1;
  const q = { id: d.ids.next('q'), tenantId, key, name: i.name.trim(), color: COLORS.includes(i.color ?? '') ? i.color! : 'var(--bl)', summary: i.summary?.slice(0, 120) ?? '', position: pos, active: i.active ?? true, marksRecovery: !!i.marksRecovery, conditions: i.conditions, steps: i.steps };
  d.repos.queues.insert(q);
  audit(d, actor, 'queue.create', q.id, { name: q.name });
  return queueDto(q, 0);
}
