import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileFlow, flowTemplate, flowFromQueues, emptyFlow, formatWhen, type FlowGraph } from '../../src/domain/flow';
import { matches, stepDelay, validateQueue } from '../../src/domain/queueRules';

const g = (nodes: FlowGraph['nodes'], pairs: [string, string][]): FlowGraph => ({ nodes, edges: pairs.map(([from, to], i) => ({ id: `e${i}`, from, to })) });
const start = { id: 'start', type: 'start' as const, x: 0, y: 0, data: {} };

test('modelo pronto compila em filas válidas, na ordem de cima para baixo', () => {
  const { queues, issues } = compileFlow(flowTemplate());
  assert.deepEqual(issues, []);
  assert.deepEqual(queues.map((q) => q.name), ['Recuperação de venda', 'Quer comprar celular', 'Assistência técnica', 'Atendimento']);
  const rec = queues[0];
  assert.deepEqual(rec.conditions.map((c) => [c.join, c.field]), [['SE', 'intent'], ['E', 'last_customer_reply']]);
  assert.equal(queues[3].conditions[0].field, 'any');
  assert.deepEqual(queues[2].steps.map((s) => s.action), ['assign_agent']);
  assert.equal(rec.marksRecovery, true);
  assert.deepEqual(rec.steps.map((s) => [s.when, s.action, s.detail.slice(0, 9)]), [['Na hora', 'ai_followup', 'Retoma o '], ['1 dia', 'send_audio', 'follow_up'], ['1 dia', 'offer_coupon', 'Até 5% de'], ['3 dias', 'assign_agent', 'Uma pesso']]);
  for (const q of queues) { validateQueue(q); for (const s of q.steps) stepDelay(s.when, 0); }
});

test('várias setas até a mesma fila viram OU; condições em sequência viram E', () => {
  const nodes: FlowGraph['nodes'] = [
    start,
    { id: 'a', type: 'condition', x: 1, y: 0, data: { field: 'total_spent', op: 'gt', value: 'R$ 500' } },
    { id: 'b', type: 'condition', x: 2, y: 0, data: { field: 'orders', op: 'gt', value: '2' } },
    { id: 'c', type: 'condition', x: 1, y: 1, data: { field: 'tag', op: 'contains', value: 'vip' } },
    { id: 'q', type: 'queue', x: 3, y: 0, data: { name: 'Especiais' } },
  ];
  const { queues, issues } = compileFlow(g(nodes, [['start', 'a'], ['a', 'b'], ['b', 'q'], ['start', 'c'], ['c', 'q']]));
  assert.deepEqual(issues, []);
  assert.deepEqual(queues[0].conditions.map((c) => c.join), ['SE', 'E', 'OU']);
  const base = { now: 0, firstSeenAt: 0, lastCustomerReplyAt: 0, productMentioned: null, recoveryStatus: 'none' };
  assert.equal(matches(queues[0].conditions, { ...base, totalSpentCents: 60000, ordersCount: 3, tags: [] }), true);
  assert.equal(matches(queues[0].conditions, { ...base, totalSpentCents: 60000, ordersCount: 1, tags: [] }), false);
  assert.equal(matches(queues[0].conditions, { ...base, totalSpentCents: 0, ordersCount: 0, tags: ['VIP'] }), true);
});

test('seta direto do início = fila para qualquer cliente; esperas somam até a ação', () => {
  const nodes: FlowGraph['nodes'] = [
    start,
    { id: 'q', type: 'queue', x: 1, y: 0, data: { name: 'Atendimento' } },
    { id: 'w1', type: 'wait', x: 2, y: 0, data: { amount: 2, unit: 'h' } },
    { id: 'w2', type: 'wait', x: 3, y: 0, data: { amount: 30, unit: 'min' } },
    { id: 'a', type: 'action', x: 4, y: 0, data: { action: 'ai_followup' } },
  ];
  const { queues } = compileFlow(g(nodes, [['start', 'q'], ['q', 'w1'], ['w1', 'w2'], ['w2', 'a']]));
  assert.equal(matches(queues[0].conditions, { now: 0, totalSpentCents: 0, firstSeenAt: 0, ordersCount: 0, lastCustomerReplyAt: null, productMentioned: null, tags: [], recoveryStatus: 'none' }), true);
  assert.equal(queues[0].steps[0].when, '150 min');
  assert.equal(stepDelay(queues[0].steps[0].when, 0), 150 * 60_000);
  assert.equal(formatWhen(2880), '2 dias');
});

test('erros apontam o bloco: fila solta, ligação proibida, círculo, nome repetido, etapas em paralelo', () => {
  const loose = compileFlow(g([start, { id: 'q', type: 'queue', x: 0, y: 0, data: { name: 'X' } }], []));
  assert.equal(loose.issues[0].nodeId, 'q');
  const bad = compileFlow(g([start, { id: 'w', type: 'wait', x: 0, y: 0, data: { amount: 1, unit: 'h' } }], [['start', 'w']]));
  assert.match(bad.issues[0].message, /não pode seguir/);
  const loop = compileFlow(g([start, { id: 'a', type: 'condition', x: 0, y: 0, data: { field: 'orders', op: 'gt', value: '1' } }, { id: 'b', type: 'condition', x: 0, y: 0, data: { field: 'orders', op: 'gt', value: '2' } }], [['start', 'a'], ['a', 'b'], ['b', 'a']]));
  assert.match(loop.issues[0].message, /círculo/);
  const dup = compileFlow(g([start, { id: 'q1', type: 'queue', x: 0, y: 0, data: { name: 'Fila' } }, { id: 'q2', type: 'queue', x: 0, y: 1, data: { name: 'fila' } }], [['start', 'q1'], ['start', 'q2']]));
  assert.equal(dup.issues[0].nodeId, 'q2');
  const par = compileFlow(g([start, { id: 'q', type: 'queue', x: 0, y: 0, data: { name: 'Q' } }, { id: 'a', type: 'action', x: 0, y: 0, data: { action: 'ai_followup' } }, { id: 'b', type: 'action', x: 0, y: 0, data: { action: 'offer_coupon' } }], [['start', 'q'], ['q', 'a'], ['q', 'b']]));
  assert.equal(par.issues[0].nodeId, 'q');
  const badCond = compileFlow(g([start, { id: 'c', type: 'condition', x: 0, y: 0, data: { field: 'first_seen', op: 'within_last', value: 'ontem' } }], [['start', 'c']]));
  assert.equal(badCond.issues[0].nodeId, 'c');
  assert.deepEqual(compileFlow(emptyFlow()), { queues: [], issues: [] });
});

test('filas antigas viram desenho e o desenho volta às mesmas regras', () => {
  const { queues } = compileFlow(flowTemplate());
  const back = compileFlow(flowFromQueues(queues.map((q) => ({ ...q })), (w) => stepDelay(w, 0)));
  assert.deepEqual(back.issues, []);
  assert.deepEqual(back.queues.map((q) => [q.name, q.conditions.length, q.steps.map((s) => s.when).join(',')]), queues.map((q) => [q.name, q.conditions.length, q.steps.map((s) => s.when).join(',')]));
});
