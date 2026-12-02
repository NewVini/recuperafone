import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { importProductsCsv, recognizedColumns, countModels } from '../../domain/csv';
import { formatInt } from '../../domain/money';

/** POST /inventory/import — CSV com mapeamento automático de colunas. Cria ou atualiza por SKU (upsert). */
export function importInventoryCsv(d: Deps, actor: Actor, csv: string, opts: { dryRun?: boolean } = {}) {
  const tenantId = tenantOf(actor);
  const parsed = importProductsCsv(csv);
  const now = d.clock.now();
  let created = 0, updated = 0;
  if (!opts.dryRun) {
    d.uow.transaction(() => {
      for (const it of parsed.items) {
        const ex = d.repos.products.getBySku(tenantId, it.sku);
        if (ex) {
          const delta = it.stock - ex.stock;
          d.repos.products.update({ ...ex, name: it.name, model: it.model, priceCents: it.priceCents || ex.priceCents, stock: it.stock, stockMax: Math.max(ex.stockMax, it.stock), updatedAt: now, active: true });
          if (delta) d.repos.products.addMovement({ id: d.ids.next('mov'), tenantId, productId: ex.id, delta, reason: 'import', ref: null, balanceAfter: it.stock, createdAt: now, userId: actor.userId });
          updated++;
        } else {
          const id = d.ids.next('p');
          d.repos.products.insert({ id, tenantId, name: it.name, model: it.model, sku: it.sku, priceCents: it.priceCents, stock: it.stock, stockMax: Math.max(20, it.stock), sold30d: 0, active: true, createdAt: now, updatedAt: now });
          if (it.stock) d.repos.products.addMovement({ id: d.ids.next('mov'), tenantId, productId: id, delta: it.stock, reason: 'import', ref: null, balanceAfter: it.stock, createdAt: now, userId: actor.userId });
          created++;
        }
      }
    });
    d.repos.products.clearDraft(tenantId);
    audit(d, actor, 'inventory.import', null, { created, updated, errors: parsed.errors.length });
  }
  const names: Record<string, string> = { name: 'Nome', sku: 'SKU', price: 'Preço', stock: 'Estoque', color: 'Cor', size: 'Tamanho' };
  const models = countModels(parsed.items);
  return { created, updated, total: parsed.items.length, models, summary: `${formatInt(models)} produtos · ${formatInt(parsed.items.length)} variações`, columns: recognizedColumns(parsed), errors: parsed.errors, mapping: Object.fromEntries(Object.entries(parsed.mapping).map(([k, v]) => [names[k] ?? k, parsed.headers[v as number]])), dryRun: !!opts.dryRun };
}

/** Rascunho do onboarding: guarda o arquivo escolhido (sem importar) e devolve a prévia das colunas. */
export function saveInventoryDraft(d: Deps, actor: Actor, fileName: string, csv: string) {
  const tenantId = tenantOf(actor);
  const preview = importInventoryCsv(d, actor, csv, { dryRun: true });
  d.repos.products.saveDraft(tenantId, (fileName || 'estoque.csv').replace(/[^\w .()-]/g, '').slice(0, 80) || 'estoque.csv', csv, d.clock.now());
  return getInventoryDraft(d, actor) ?? preview;
}
export function getInventoryDraft(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const dr = d.repos.products.getDraft(tenantId);
  if (!dr) return null;
  return { fileName: dr.fileName, ...importInventoryCsv(d, actor, dr.csv, { dryRun: true }) };
}
export function importInventoryDraft(d: Deps, actor: Actor) {
  const dr = d.repos.products.getDraft(tenantOf(actor));
  if (!dr) return null;
  return importInventoryCsv(d, actor, dr.csv);
}
