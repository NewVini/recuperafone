import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockOut, adjustStock, stockState } from '../../src/domain/inventory';
import { importProductsCsv, parseCsv, autoMapColumns } from '../../src/domain/csv';

test('saída de estoque gera movimento e nunca fica negativo', () => {
  const m = stockOut('p1', 3, 1, 'sale', 'sale_1');
  assert.deepEqual(m, { productId: 'p1', delta: -1, reason: 'sale', ref: 'sale_1', balanceAfter: 2 });
  assert.throws(() => stockOut('p1', 0, 1, 'sale'), (e: any) => e.code === 'INSUFFICIENT_STOCK');
  assert.throws(() => stockOut('p1', 3, 0, 'sale'), (e: any) => e.code === 'VALIDATION');
  assert.throws(() => adjustStock('p1', 2, -3), (e: any) => e.code === 'INSUFFICIENT_STOCK');
  assert.equal(adjustStock('p1', 2, 5).balanceAfter, 7);
});
test('estado do estoque', () => {
  assert.equal(stockState(0), 'out'); assert.equal(stockState(5), 'low'); assert.equal(stockState(6), 'ok');
});
test('CSV com ; aspas e mapeamento automático', () => {
  const csv = 'Produto;Código;Preço;Qtd\n"Runner Pro; preto 38";RP-38-PT;"349,90";3\nSlide;SC-39;119,90;4\n;X;1;1\n';
  assert.equal(parseCsv(csv)[1][0], 'Runner Pro; preto 38');
  assert.deepEqual(autoMapColumns(['Produto', 'Código', 'Preço', 'Qtd']), { name: 0, sku: 1, price: 2, stock: 3 });
  const r = importProductsCsv(csv);
  assert.equal(r.items.length, 2); assert.equal(r.items[0].priceCents, 34990); assert.equal(r.errors.length, 1);
});
test('CSV sem colunas obrigatórias falha', () => {
  assert.throws(() => importProductsCsv('a,b\n1,2'), /nome e SKU/);
});
