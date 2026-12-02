import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';

/** GET /customers/:id/export — LGPD: portabilidade (todos os dados do titular em JSON). */
export function exportCustomer(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.customers.get(tenantId, id), 'Cliente');
  const conversations = d.repos.conversations.byCustomer(tenantId, id).map((x) => ({ ...x, messages: d.repos.conversations.messages(tenantId, x.id).map((m) => ({ direction: m.direction, text: m.text, at: new Date(m.createdAt).toISOString() })) }));
  audit(d, actor, 'lgpd.export', id);
  return {
    exportedAt: new Date(d.clock.now()).toISOString(),
    customer: { name: c.name, phone: c.phone, email: c.email, city: c.city, tags: c.tags, firstSeenAt: new Date(c.firstSeenAt).toISOString(), totalSpentCents: c.totalSpentCents, ordersCount: c.ordersCount, aiSummary: c.aiSummary },
    sales: d.repos.sales.byCustomer(tenantId, id),
    notes: d.repos.customers.notes(tenantId, id).map((n) => ({ text: n.text, at: new Date(n.createdAt).toISOString() })),
    journey: d.repos.customers.journey(tenantId, id),
    conversations,
  };
}
