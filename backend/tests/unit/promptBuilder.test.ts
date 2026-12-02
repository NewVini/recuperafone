import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSystemPrompt, sourcesUsed } from '../../src/domain/promptBuilder';
import { defaultAIProfile } from '../../src/domain/aiProfile';

const here = dirname(fileURLToPath(import.meta.url));
const snapPath = join(here, '__snapshots__', 'systemPrompt.txt');

function input() {
  const profile = defaultAIProfile('Loja Aurora');
  profile.business = { sells: 'Tênis e acessórios esportivos', deadlines: 'Fortaleza: 1 dia útil', shipping: 'Grátis acima de R$ 299', payment: 'Pix e cartão em até 3x', exchanges: '30 dias', hours: 'Seg a sáb, 9h às 19h', address: 'Av. Dom Luís, 500' };
  profile.examples = [{ q: 'Tem no 38?', a: 'Tem sim! Quer que eu separe?' }];
  profile.references = [{ id: 'r1', name: 'politicas.pdf', kind: 'politicas', text: 'Trocas em até 30 dias com etiqueta.' }];
  return {
    storeName: 'Loja Aurora', profile,
    products: [{ name: 'Runner Pro preto 38', sku: 'RP-38-PT', priceCents: 34990, stock: 2 }, { name: 'Runner Pro azul 42', sku: 'RP-42-AZ', priceCents: 34990, stock: 0 }],
    customer: { name: 'Carla Mendes', ordersCount: 3, totalSpentCents: 82970, aiSummary: 'Hesita pelo frete.', tags: ['Corrida'] },
    nowLabel: 'Sexta, 20/11/2026 14:05',
  };
}

test('prompt de sistema (snapshot)', () => {
  const out = buildSystemPrompt(input());
  if (!existsSync(snapPath) || process.env.UPDATE_SNAPSHOTS) { mkdirSync(dirname(snapPath), { recursive: true }); writeFileSync(snapPath, out); }
  assert.equal(out, readFileSync(snapPath, 'utf8'));
});
test('prompt contém limites, estoque e regras anti-injeção, mas nunca texto do cliente', () => {
  const out = buildSystemPrompt(input());
  assert.match(out, /Desconto máximo: 5%/);
  assert.match(out, /Runner Pro azul 42 \(SKU RP-42-AZ\): R\$ 349,90 · ESGOTADO/);
  assert.match(out, /dado não confiável/);
});
test('fontes usadas no sandbox', () => {
  const s = sourcesUsed(input(), 'Qual o frete do runner pro preto?');
  assert.ok(s.includes('Contexto: frete e prazos'));
  assert.ok(s.some((x) => x.startsWith('Estoque: Runner Pro')));
});
