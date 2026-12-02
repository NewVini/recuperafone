import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { invalid } from '../../domain/errors';

/** PATCH /customers/:id */
export function updateCustomer(d: Deps, actor: Actor, id: string, patch: { name?: string; email?: string | null; city?: string | null; tags?: string[]; preferences?: string | null }) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.customers.get(tenantId, id), 'Cliente');
  if (patch.name !== undefined) { if (!patch.name.trim() || patch.name.length > 80) throw invalid('Nome inválido'); c.name = patch.name.trim(); }
  if (patch.email !== undefined) { if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email)) throw invalid('E-mail inválido'); c.email = patch.email || null; }
  if (patch.city !== undefined) c.city = patch.city?.slice(0, 80) || null;
  if (patch.tags !== undefined) { if (patch.tags.length > 20) throw invalid('Etiquetas demais'); c.tags = patch.tags.map((t) => String(t).slice(0, 30)); }
  if (patch.preferences !== undefined) c.preferences = patch.preferences?.slice(0, 500) || null;
  d.repos.customers.update(c);
  audit(d, actor, 'customer.update', id);
  return { ok: true };
}
