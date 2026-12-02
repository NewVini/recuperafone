import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { productDto } from '../presenters';
import { validateProductInput, type ProductInput } from './createProduct';

/** PATCH /products/:id — nome, SKU, preço, capacidade. Estoque só muda por /adjust (gera movimento). */
export function updateProduct(d: Deps, actor: Actor, id: string, patch: Partial<ProductInput> & { active?: boolean }) {
  const tenantId = tenantOf(actor);
  const p = requireFound(d.repos.products.get(tenantId, id), 'Produto');
  if (patch.stock !== undefined) throw new DomainError('VALIDATION', 'Use o ajuste de estoque para mudar quantidades');
  validateProductInput(patch, true);
  if (patch.sku && patch.sku.toUpperCase() !== p.sku && d.repos.products.getBySku(tenantId, patch.sku.toUpperCase())) throw new DomainError('CONFLICT', 'SKU já usado');
  const next = { ...p, name: patch.name?.trim() ?? p.name, sku: patch.sku?.toUpperCase() ?? p.sku, priceCents: patch.priceCents ?? p.priceCents, stockMax: patch.stockMax ?? p.stockMax, active: patch.active ?? p.active, updatedAt: d.clock.now() };
  d.repos.products.update(next);
  audit(d, actor, 'product.update', id, { priceChanged: patch.priceCents !== undefined });
  return productDto(next);
}
