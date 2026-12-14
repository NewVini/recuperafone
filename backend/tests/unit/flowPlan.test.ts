import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePlan, graphFromPlan, planFromGraph, keepQueueIds } from '../../src/domain/flowPlan';
import { compileFlow, queueKeyOf } from '../../src/domain/flow';
import { mockFlowPlan } from '../../src/infrastructure/ai/MockProvider';

test('plano da IA: chaves em português, tipos soltos e o que não existe é ignorado', () => {
  const plan = sanitizePlan({ filas: [
    { nome: 'Follow-up', cor: 'var(--or)', recuperacao: true, distribuicao: 'pull',
      quando: [{ campo: 'intent', op: 'eq', valor: 'comprar_celular' }, { campo: 'inventado', op: 'eq', valor: 'x' }],
      etapas: [{ acao: 'ai_followup', titulo: 'Follow-up 1', detalhe: 'retoma' }, { espera: { quantidade: '2', unidade: 'horas' } }, { espera: { quantidade: 90, unidade: 'd' } }, { acao: 'apagar_tudo' }, { acao: 'send_audio', detalhe: 'categoria-que-nao-existe' }] },
    { nome: 'Follow-up', quando: [], etapas: [] },
    { nome: '', quando: [], etapas: [] },
  ] });
  assert.equal(plan.queues.length, 2);
  const [a, b] = plan.queues;
  assert.equal(a.handoff, 'pull'); assert.equal(a.recovery, true); assert.equal(a.color, 'var(--or)');
  assert.deepEqual(a.when, [[{ field: 'intent', op: 'eq', value: 'comprar_celular' }]], 'um grupo só; campo inventado sai');
  assert.deepEqual(a.steps, [
    { action: 'ai_followup', label: 'Follow-up 1', detail: 'retoma' },
    { wait: { amount: 2, unit: 'h' } },
    { action: 'send_audio', label: undefined, detail: 'follow_up' },
  ], 'espera acima de 60 dias e ação desconhecida saem; áudio sem categoria vira follow_up');
  assert.equal(b.name, 'Follow-up (2)', 'nome repetido ganha número');
  assert.equal(b.handoff, 'auto');
});

test('plano → desenho válido no editor, na mesma ordem, e o desenho volta ao mesmo plano', () => {
  const plan = sanitizePlan(mockFlowPlan('Quero follow-up para quem sumiu, fila VIP para quem gastou muito com quem puxar primeiro, e assistência técnica').fluxo);
  assert.deepEqual(plan.queues.map((q) => q.name), ['Follow-up de quem sumiu', 'Clientes VIP', 'Assistência técnica', 'Atendimento']);
  const g = graphFromPlan(plan);
  const { queues, issues } = compileFlow(g);
  assert.deepEqual(issues, []);
  assert.deepEqual(queues.map((q) => q.name), plan.queues.map((q) => q.name), 'prioridade de cima para baixo');
  assert.equal(queues[1].handoff, 'pull');
  assert.equal(queues[0].marksRecovery, true);
  assert.ok(queues[0].steps.length >= 4);
  assert.deepEqual(queues[3].conditions.filter((c) => c.field !== 'any'), [], 'última fila recebe qualquer cliente');
  // ida e volta
  const back = planFromGraph(g)!;
  assert.deepEqual(back.queues.map((q) => [q.name, q.handoff, q.when.length, q.steps.length]), plan.queues.map((q) => [q.name, q.handoff, q.when.length, q.steps.length]));
  // nenhum bloco em cima do outro
  const pos = new Set(g.nodes.map((n) => `${n.x}:${n.y}`));
  assert.equal(pos.size, g.nodes.length);
});

test('refazer o fluxo mantém o id (e a chave) das filas que continuam com o mesmo nome', () => {
  const before = graphFromPlan(sanitizePlan({ filas: [{ nome: 'VIP', quando: [[{ campo: 'total_spent', op: 'gt', valor: 'R$ 2.000' }]], etapas: [] }, { nome: 'Atendimento', quando: [], etapas: [] }] }));
  // desenho salvo pela pessoa com ids próprios
  const saved = { nodes: before.nodes.map((n) => ({ ...n, id: n.id === 'q1' ? 'q_vip_antigo' : n.id === 'q2' ? 'q1' : n.id })), edges: before.edges.map((e) => ({ ...e, from: e.from, to: e.to === 'q1' ? 'q_vip_antigo' : e.to === 'q2' ? 'q1' : e.to })) };
  const next = graphFromPlan(sanitizePlan({ filas: [{ nome: 'Novos', quando: [[{ campo: 'intent', op: 'eq', valor: 'comprar_celular' }]], etapas: [] }, { nome: 'vip', quando: [[{ campo: 'total_spent', op: 'gt', valor: 'R$ 3.000' }]], etapas: [] }, { nome: 'Atendimento', quando: [], etapas: [] }] }));
  const kept = keepQueueIds(next, saved);
  const { queues, issues } = compileFlow(kept);
  assert.deepEqual(issues, []);
  const key = (name: string) => queues.find((q) => q.name.toLowerCase() === name.toLowerCase())!.key;
  assert.equal(key('VIP'), queueKeyOf('q_vip_antigo'));
  assert.equal(key('Atendimento'), queueKeyOf('q1'));
  assert.notEqual(key('Novos'), queueKeyOf('q1'), 'a fila nova não toma a chave de outra');
  assert.equal(new Set(kept.nodes.map((n) => n.id)).size, kept.nodes.length, 'ids únicos');
  assert.ok(kept.edges.every((e) => kept.nodes.some((n) => n.id === e.from) && kept.nodes.some((n) => n.id === e.to)));
});
