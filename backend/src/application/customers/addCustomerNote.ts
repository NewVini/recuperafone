import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { invalid } from '../../domain/errors';

/** POST /customers/:id/notes */
export function addCustomerNote(d: Deps, actor: Actor, id: string, text: string) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.customers.get(tenantId, id), 'Cliente');
  const t = String(text ?? '').trim();
  if (!t || t.length > 2000) throw invalid('Nota vazia ou longa demais');
  const note = { id: d.ids.next('note'), tenantId, customerId: id, authorId: actor.userId, authorName: actor.name, text: t, createdAt: d.clock.now() };
  d.repos.customers.addNote(note);
  audit(d, actor, 'customer.note', id);
  return { id: note.id };
}
