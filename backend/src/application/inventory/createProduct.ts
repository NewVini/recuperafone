import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { productDto } from '../presenters';

export interface ProductInput { name: string; sku: string; priceCents: number; stock: number; stockMax?: number }

export function validateProductInput(i: Partial<ProductInput>, partial = false) {
  if (!partial || i.name !== undefined) if (!i.name || !String(i.name).trim() || String(i.name).length > 120) throw invalid('Nome do produto inválido');
  if (!partial || i.sku !== undefined) if (!i.sku || !/^[A-Za-z0-9._-]{1,40}$/.test(String(i.sku))) throw invalid('SKU inválido (letras, números, ponto, hífen)');
  if (!partial || i.priceCents !== undefined) if (!Number.isInteger(i.priceCents) || (i.priceCents as number) < 0) throw invalid('Preço inválido');
  if (!partial || i.stock !== undefined) if (!Number.isInteger(i.stock) || (i.stock as number) < 0) throw invalid('Estoque não pode ser negativo');
}

/** POST /products */
export function createProduct(d: Deps, actor: Actor, i: ProductInput) {
  const tenantId = tenantOf(actor);
  validateProductInput(i);
  const sku = i.sku.toUpperCase();
  if (d.repos.products.getBySku(tenantId, sku)) throw new DomainError('CONFLICT', 'Já existe um produto com este SKU');
  const now = d.clock.now();
  const p = { id: d.ids.next('p'), tenantId, name: i.name.trim(), sku, priceCents: i.priceCents, stock: i.stock, stockMax: Math.max(i.stockMax ?? 20, i.stock), sold30d: 0, active: true, createdAt: now, updatedAt: now };
  d.uow.transaction(() => {
    d.repos.products.insert(p);
    if (p.stock > 0) d.repos.products.addMovement({ id: d.ids.next('mov'), tenantId, productId: p.id, delta: p.stock, reason: 'manual', ref: null, balanceAfter: p.stock, createdAt: now, userId: actor.userId });
  });
  audit(d, actor, 'product.create', p.id);
  return productDto(p);
}
