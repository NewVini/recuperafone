import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, matches, planSteps, stepDelay, parseDuration, validateQueue, type QueueDef, type CustomerFacts } from '../../src/domain/queueRules';
import { TIME } from '../../src/domain/time';

const NOW = Date.parse('2026-11-20T17:05:00Z'); // 14:05 em Fortaleza (sexta)
const base: CustomerFacts = { now: NOW, totalSpentCents: 0, firstSeenAt: NOW - 2 * TIME.DAY, ordersCount: 0, lastCustomerReplyAt: NOW - 1 * TIME.HOUR, productMentioned: null, tags: [], recoveryStatus: 'none' };

const Q: QueueDef[] = [
  { id: 'q1', key: 'vip', name: 'Clientes VIP', color: '', summary: '', position: 1, active: true, conditions: [{ join: 'SE', field: 'total_spent', op: 'gt', value: 'R$ 500' }], steps: [{ when: 'Na hora', action: 'assign_agent', what: 'Atribuir a atendente', detail: '' }] },
  { id: 'q2', key: 'novos', name: 'Clientes novos', color: '', summary: '', position: 2, active: true, conditions: [{ join: 'SE', field: 'first_seen', op: 'within_last', value: '7 dias' }, { join: 'E', field: 'orders', op: 'eq', value: '0' }], steps: [{ when: 'Na hora', action: 'ai_reply', what: 'IA responde', detail: '' }, { when: '24 h', action: 'ai_followup', what: 'Follow-up', detail: '' }] },
  { id: 'q3', key: 'rec', name: 'Em recuperação', color: '', summary: '', position: 3, active: true, conditions: [{ join: 'SE', field: 'last_customer_reply', op: 'more_than_ago', value: '24 horas' }, { join: 'E', field: 'product_mentioned', op: 'exists', value: 'em estoque' }], steps: [{ when: '24 h', action: 'ai_followup', what: 'Follow-up 1', detail: '' }, { when: '48 h', action: 'offer_coupon', what: 'Follow-up 2 com cupom', detail: '' }, { when: '72 h', action: 'assign_agent', what: 'Passar para a equipe', detail: '' }] },
  { id: 'q4', key: 'antigos', name: 'Antigos sem resposta', color: '', summary: '', position: 4, active: true, conditions: [{ join: 'SE', field: 'last_customer_reply', op: 'more_than_ago', value: '30 dias' }], steps: [{ when: 'Seg 10h', action: 'reactivation', what: 'Campanha de reativação', detail: '' }] },
];

test('prioridade: VIP vence mesmo casando com outras', () => {
  assert.equal(classify(Q, { ...base, totalSpentCents: 82970 })?.key, 'vip');
});
test('cliente novo sem pedidos cai em novos', () => {
  assert.equal(classify(Q, base)?.key, 'novos');
});
test('sem resposta há mais de 24h com produto em estoque → em recuperação', () => {
  const f = { ...base, firstSeenAt: NOW - 30 * TIME.DAY, ordersCount: 1, lastCustomerReplyAt: NOW - 25 * TIME.HOUR, productMentioned: { inStock: true } };
  assert.equal(classify(Q, f)?.key, 'rec');
  assert.equal(classify(Q, { ...f, productMentioned: { inStock: false } }), null);
});
test('fila desativada é ignorada', () => {
  const qs = Q.map((q) => (q.key === 'vip' ? { ...q, active: false } : q));
  assert.equal(classify(qs, { ...base, totalSpentCents: 90000 })?.key, 'novos');
});
test('E tem precedência sobre OU', () => {
  const conds = [
    { join: 'SE' as const, field: 'orders' as const, op: 'gt' as const, value: '5' },
    { join: 'E' as const, field: 'total_spent' as const, op: 'gt' as const, value: 'R$ 1.000' },
    { join: 'OU' as const, field: 'tag' as const, op: 'contains' as const, value: 'vip' },
  ];
  assert.equal(matches(conds, { ...base, tags: ['VIP'] }), true);
  assert.equal(matches(conds, { ...base, ordersCount: 6 }), false);
  assert.equal(matches(conds, { ...base, ordersCount: 6, totalSpentCents: 200000 }), true);
});
test('planeja etapas com atrasos e dia da semana', () => {
  const steps = planSteps(Q[2], NOW);
  assert.deepEqual(steps.map((s) => (s.runAt - NOW) / TIME.HOUR), [24, 48, 72]);
  const monday = NOW + stepDelay('Seg 10h', NOW);
  assert.equal(new Date(monday).toISOString(), '2026-11-23T13:00:00.000Z');
});
test('parseDuration e validação', () => {
  assert.equal(parseDuration('7 dias'), 7 * TIME.DAY);
  assert.equal(parseDuration('24 horas'), 24 * TIME.HOUR);
  assert.throws(() => parseDuration('ontem'));
  assert.throws(() => validateQueue({ name: 'X', conditions: [], steps: [] }));
  assert.throws(() => validateQueue({ name: 'X', conditions: [{ join: 'SE', field: 'orders', op: 'exists', value: '1' }], steps: [] }));
  validateQueue({ name: 'Ok', conditions: Q[2].conditions, steps: Q[2].steps });
});
