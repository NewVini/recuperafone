import type { Deps, Actor } from '../shared';
import { tenantOf, clampLimit, thisMonth, monthStart } from '../shared';
import { customerListItem } from '../presenters';
import { avatarUrl } from '../whatsapp/avatars';
import { formatInt } from '../../domain/money';
import { scopeFor } from '../team/access';

/** GET /customers?segment=&q= — paginação por cursor + indicadores da base. */
export function listCustomers(d: Deps, actor: Actor, f: { segment?: string; q?: string; cursor?: string; limit?: number }) {
  const tenantId = tenantOf(actor);
  // atendente: só os leads das conversas que ele enxerga (os dele e os que estão com a IA nas filas dele)
  const scope = scopeFor(d, actor);
  const page = d.repos.customers.list(tenantId, { segment: f.segment && f.segment !== 'todos' ? f.segment : undefined, q: f.q?.slice(0, 80) || undefined, cursor: f.cursor, limit: clampLimit(f.limit, 50), scope });
  const now = d.clock.now();
  const all = d.repos.customers.all(tenantId);
  const buyers = all.filter((c) => c.ordersCount >= 1).length;
  const repeat = all.filter((c) => c.ordersCount >= 2).length;
  return {
    items: page.items.map((c) => ({ ...customerListItem(c, now, d.config.tzOffsetMin, avatarUrl(d, c)), openConversationId: d.repos.conversations.openByCustomer(tenantId, c.id)?.id ?? null })),
    mineOnly: !!scope,
    total: page.total, totalLabel: formatInt(page.total), nextCursor: page.nextCursor,
    stats: { customers: formatInt(all.length), newThisMonth: formatInt(d.repos.stats.leadCount(tenantId, thisMonth(d))), recoveredThisMonth: formatInt(d.repos.sales.recoveredCustomersSince(tenantId, monthStart(d))), repurchase: buyers ? `${Math.round((repeat / buyers) * 100)}%` : '0%' },
  };
}
