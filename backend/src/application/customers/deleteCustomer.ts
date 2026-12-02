import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';

/** DELETE /customers/:id — LGPD: eliminação dos dados pessoais (conversas, mensagens, notas, vendas). O hash pseudonimizado do lead é mantido para faturamento.. */
export function deleteCustomer(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.customers.get(tenantId, id), 'Cliente');
  d.uow.transaction(() => {
    for (const conv of d.repos.conversations.byCustomer(tenantId, id)) d.repos.jobs.cancelForConversation(tenantId, conv.id);
    d.repos.conversations.deleteByCustomer(tenantId, id);
    d.repos.sales.deleteByCustomer(tenantId, id);
    d.repos.customers.delete(tenantId, id);
    audit(d, actor, 'lgpd.delete', id);
  });
  return { deleted: true };
}
