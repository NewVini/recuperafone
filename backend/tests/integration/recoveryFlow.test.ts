import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { tick } from '../../src/application/jobs/runDueJobs';
import { TIME } from '../../src/domain/time';

const INST = 'rf-t_aurora';
const T = 't_aurora';

/** IA de mentira que pede uma ferramenta na primeira chamada e responde texto na segunda. */
function scriptedAI(d: any, tool: { name: string; args: Record<string, unknown> } | null, text: string) {
  (d.llm as any).forTenant = () => ({
    name: 'roteiro',
    generate: async (req: any) => (req.tools && tool ? { text: '', toolCalls: [tool], usage: { inputTokens: 1, outputTokens: 1 } } : { text, toolCalls: [], usage: { inputTokens: 1, outputTokens: 1 } }),
  });
}

async function withDefaultFlow() {
  const ctx = await startTestApp({ seed: true });
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const tpl = await owner.get('/api/v1/flow/template');
  assert.equal((await owner.put('/api/v1/flow', { graph: tpl.body.graph })).status, 200);
  return { ctx, owner, d: ctx.app.deps };
}

test('botão "Enviar para o fluxo de recuperação": conversa que não caiu sozinha entra na fila e recebe os follow-ups', async () => {
  const { ctx, owner, d } = await withDefaultFlow();
  try {
    const qName = (id: string) => d.repos.queues.getByKey(T, d.repos.conversations.get(T, id)!.queueKey!)?.name;
    // cliente que não citou celular: fica em Atendimento, sem intenção e sem follow-up
    const r = await ctx.fake.receive(INST, '5511955554444', 'oi, quais vocês têm?', 'Vini');
    const id = r.body.results[0].conversationId;
    assert.equal(qName(id), 'Atendimento');
    const before = await owner.get(`/api/v1/conversations/${id}`);
    assert.deepEqual({ inFlow: before.body.recoveryFlow.inFlow, can: before.body.recoveryFlow.can, queue: before.body.recoveryFlow.queue }, { inFlow: false, can: true, queue: 'Recuperação de venda' });

    const sent = await owner.post(`/api/v1/conversations/${id}/recovery-flow`, {});
    assert.equal(sent.status, 200, JSON.stringify(sent.body));
    assert.equal(sent.body.queue, 'Recuperação de venda');
    assert.equal(sent.body.next.label, 'Follow-up 1');
    const conv = d.repos.conversations.get(T, id)!;
    assert.equal(qName(id), 'Recuperação de venda');
    assert.equal(conv.recoveryStatus, 'in_recovery');
    assert.equal(conv.intent, 'comprar_celular');
    assert.ok(d.repos.jobs.pendingForConversation(T, id).length >= 3, 'etapas da fila agendadas');
    assert.ok(d.repos.conversations.messages(T, id).some((m) => m.direction === 'system' && m.text === 'Enviada por Larissa · movida para Recuperação de venda'));
    const after = await owner.get(`/api/v1/conversations/${id}`);
    assert.equal(after.body.recoveryFlow.inFlow, true);
    assert.equal(after.body.recoveryFlow.next.label, 'Follow-up 1');

    // de novo: já está no fluxo
    const again = await owner.post(`/api/v1/conversations/${id}/recovery-flow`, {});
    assert.equal(again.status, 409);

    // o follow-up 1 sai no próximo ciclo (sexta 14:05, loja aberta)
    const sentBefore = ctx.fake.sent.length;
    await tick(d);
    assert.equal(ctx.fake.sent.length, sentBefore + 1, 'follow-up enviado');
    assert.ok(d.repos.conversations.messages(T, id).some((m) => m.meta.followup === 1));
  } finally { await ctx.stop(); }
});

test('enviar para recuperação: conversa com atendente volta para a IA; venda confirmada não entra', async () => {
  const { ctx, owner, d } = await withDefaultFlow();
  try {
    const a = await ctx.fake.receive(INST, '5511955553333', 'oi', 'Carla');
    const idA = a.body.results[0].conversationId;
    assert.equal((await owner.post(`/api/v1/conversations/${idA}/assume`, {})).status, 200);
    assert.notEqual(d.repos.conversations.get(T, idA)!.assignedTo, 'ai');
    const r = await owner.post(`/api/v1/conversations/${idA}/recovery-flow`, {});
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(d.repos.conversations.get(T, idA)!.assignedTo, 'ai', 'follow-ups são da IA');

    const b = await ctx.fake.receive(INST, '5511955552222', 'oi', 'Davi');
    const idB = b.body.results[0].conversationId;
    assert.equal((await owner.post(`/api/v1/conversations/${idB}/mark-recovered`, { amountCents: 579900, paymentMethod: 'Pix' })).status, 200);
    const sold = await owner.post(`/api/v1/conversations/${idB}/recovery-flow`, {});
    assert.equal(sold.status, 409);
    assert.match(sold.body.error.message, /venda/);
    const det = await owner.get(`/api/v1/conversations/${idB}`);
    assert.equal(det.body.recoveryFlow.can, false);

    // outra loja não mexe
    const other = await ctx.client();
    assert.equal((await other.post(`/api/v1/conversations/${idA}/recovery-flow`, {})).status, 401);
  } finally { await ctx.stop(); }
});

test('IA consultou o estoque ou mandou foto: a conversa vira "quer comprar celular" e cai na recuperação se o cliente some', async () => {
  const { ctx, d } = await withDefaultFlow();
  try {
    const qName = (id: string) => d.repos.queues.getByKey(T, d.repos.conversations.get(T, id)!.queueKey!)?.name;
    const sku = d.repos.products.all(T).find((p) => p.stock > 0)!.sku;
    scriptedAI(d, { name: 'check_stock', args: { sku } }, 'Temos sim! Quer que eu separe?');
    // "Quais você tem?" não cita celular: quem revela a intenção é a consulta ao estoque
    const r = await ctx.fake.receive(INST, '5511955551111', 'Quais você tem?', 'Eva');
    const id = r.body.results[0].conversationId;
    assert.equal(d.repos.conversations.get(T, id)!.intent, 'comprar_celular');
    assert.equal(qName(id), 'Quer comprar celular');

    ctx.clock.advance(3 * TIME.HOUR); // cliente some (sexta 17:05, loja aberta)
    await tick(d);
    assert.equal(qName(id), 'Recuperação de venda');
    assert.equal(d.repos.conversations.get(T, id)!.recoveryStatus, 'in_recovery');
  } finally { await ctx.stop(); }
});
