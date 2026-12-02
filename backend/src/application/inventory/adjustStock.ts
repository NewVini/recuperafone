import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { adjustStock as adjustDomain } from '../../domain/inventory';
import { productDto } from '../presenters';

/** POST /products/:id/adjust {delta, reason} — gera movimento; nunca deixa negativo. */
export function adjustStock(d: Deps, actor: Actor, id: string, delta: number, reason: string = 'adjust') {
  const tenantId = tenantOf(actor);
  const now = d.clock.now();
  const p = d.uow.transaction(() => {
    const p = requireFound(d.repos.products.get(tenantId, id), 'Produto');
    const mv = adjustDomain(p.id, p.stock, delta, reason === 'return' ? 'return' : 'adjust');
    const next = { ...p, stock: mv.balanceAfter, stockMax: Math.max(p.stockMax, mv.balanceAfter), updatedAt: now };
    d.repos.products.update(next);
    d.repos.products.addMovement({ id: d.ids.next('mov'), tenantId, productId: p.id, delta: mv.delta, reason: mv.reason, ref: null, balanceAfter: mv.balanceAfter, createdAt: now, userId: actor.userId });
    return next;
  });
  d.events.publish({ type: 'StockChanged', tenantId, productId: id, stock: p.stock, at: now });
  audit(d, actor, 'stock.adjust', id, { delta });
  return productDto(p);
}
