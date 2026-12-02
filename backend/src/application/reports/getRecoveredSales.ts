import type { Deps, Actor } from '../shared';
import { tenantOf, clampLimit } from '../shared';
import { formatBRL } from '../../domain/money';
import { durationLabel } from '../../domain/time';
import { QUEUE_TAG } from '../presenters';

const QUEUE_COLORS: Record<string, [string, string]> = { rec: ['var(--ors)', 'var(--or)'], novos: ['var(--bls)', 'var(--bl)'], antigos: ['var(--line)', 'var(--mu)'], vip: ['var(--acs)', 'var(--act)'] };

/** GET /reports/recovered-sales */
export function getRecoveredSales(d: Deps, actor: Actor, limit?: number) {
  const tenantId = tenantOf(actor);
  return {
    items: d.repos.sales.listRecovered(tenantId, clampLimit(limit, 10, 100)).map((s) => ({
      id: s.id, customer: s.customerName, conversationId: s.conversationId, product: s.items.map((i) => i.name).join(', ') || '—', amount: formatBRL(s.amountCents), amountCents: s.amountCents,
      queue: s.fromQueue, queueLabel: s.fromQueue ? QUEUE_TAG[s.fromQueue] ?? s.fromQueue : '—', queueBg: QUEUE_COLORS[s.fromQueue ?? '']?.[0] ?? 'var(--line)', queueFg: QUEUE_COLORS[s.fromQueue ?? '']?.[1] ?? 'var(--mu)',
      timeToRecover: s.recoveryMs != null ? durationLabel(s.recoveryMs) : '—', by: s.origin === 'ai' ? 'IA' : `${s.agentName ?? 'Equipe'} (atendente)`, byAi: s.origin === 'ai', at: s.createdAt,
    })),
  };
}
