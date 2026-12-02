import type { Deps, Actor } from '../shared';
import type * as E from '../../domain/entities';
import { mediaUrl } from '../media/media';
import { tenantOf, clampLimit } from '../shared';
import { productDto } from '../presenters';
import { formatInt } from '../../domain/money';
import { photoGroupKey, sizeToken } from '../../domain/productSize';

/** GET /products?state=low|out&q= */
export function listProducts(d: Deps, actor: Actor, f: { state?: string; q?: string; cursor?: string; limit?: number }) {
  const tenantId = tenantOf(actor);
  const page = d.repos.products.list(tenantId, { state: f.state, q: f.q?.slice(0, 80), cursor: f.cursor, limit: clampLimit(f.limit, 50, 200) });
  // demanda perdida: produtos esgotados que clientes pediram nos últimos 7 dias (clientes distintos, conversa aberta ou encerrada)
  const since = d.clock.now() - 7 * 86_400_000;
  const all = d.repos.products.all(tenantId);
  const demand = all.filter((p) => p.stock === 0)
    .map((p) => ({ product: p.name, productId: p.id, count: d.repos.conversations.customersAskingFor(tenantId, p.id, since) }))
    .filter((x) => x.count > 0).sort((a, b) => b.count - a.count)[0] ?? null;
  // "Produtos" = modelos distintos; cada linha da tabela é uma variação (SKU)
  const photos = d.repos.media.productImageVersions(tenantId);
  // outras numerações da mesma cor/modelo (a tela oferece usar a mesma foto nelas)
  const groups = new Map<string, E.Product[]>();
  for (const p of all) { const k = photoGroupKey(p); groups.set(k, [...(groups.get(k) ?? []), p]); }
  const otherSizes = (p: E.Product) => (groups.get(photoGroupKey(p)) ?? []).filter((x) => x.id !== p.id).map((x) => sizeToken(x.name) ?? x.name)
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  return { items: page.items.map((p) => ({ ...productDto(p), model: p.model ?? null, photoGroup: { label: sizeToken(p.name) ? p.name.trim().replace(/\s+\S+$/, '') : p.name, otherSizes: otherSizes(p) }, image: photos.has(p.id) ? mediaUrl(d, 'product', tenantId, p.id, photos.get(p.id)!) : null })), nextCursor: page.nextCursor, demand, summary: { total: page.models, totalLabel: formatInt(page.models), variants: page.total, variantsLabel: formatInt(page.total), low: page.low, out: page.out, units: page.units, unitsLabel: formatInt(page.units) } };
}
