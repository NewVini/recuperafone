import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';

const T = 't_aurora';

async function setup() {
  const ctx = await startTestApp({ seed: true });
  const d = ctx.app.deps;
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
  const conv = (id: string) => d.repos.conversations.get(T, id)!;
  const pending = (id: string) => d.repos.jobs.pendingForConversation(T, id).filter((j) => j.type === 'queue_step');
  const notices = (id: string) => d.repos.conversations.messages(T, id).filter((m) => m.direction === 'system').map((m) => m.text);
  return { ctx, d, owner, bia, conv, pending, notices };
}

test('transferir para fila: a conversa segue o fluxo da nova fila (etapas antigas canceladas, sem mensagem na hora)', async () => {
  const { ctx, owner, conv, pending, notices } = await setup();
  try {
    // o menu recebe as filas ativas, a atual marcada e o que acontece em cada uma
    const det = await owner.get('/api/v1/conversations/c_rafael');
    assert.equal(det.status, 200);
    const qs = det.body.queues as any[];
    assert.deepEqual(qs.map((q) => q.key), ['vip', 'novos', 'rec', 'antigos']);
    assert.equal(qs.find((q) => q.key === 'novos').current, true);
    assert.equal(qs.find((q) => q.key === 'vip').hint, 'Vai para a equipe');
    assert.equal(qs.find((q) => q.key === 'rec').hint, 'IA segue as etapas');

    // fila de recuperação: a IA segue os follow-ups, a conversa fica "Em recuperação", o recado fica registrado
    const sentBefore = ctx.fake.sent.length;
    const r = await owner.post('/api/v1/conversations/c_rafael/transfer', { to: 'queue:rec', note: 'quer o azul no 42' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.queue, 'rec'); assert.equal(r.body.queueName, 'Em recuperação'); assert.equal(r.body.aiActive, true);
    const c = conv('c_rafael');
    assert.equal(c.queueKey, 'rec'); assert.equal(c.assignedTo, 'ai'); assert.equal(c.recoveryStatus, 'in_recovery');
    assert.deepEqual(pending('c_rafael').map((j) => j.payload.action).sort(), ['ai_followup', 'assign_agent', 'offer_coupon']);
    const n = notices('c_rafael').filter((t) => t.includes('transferiu a conversa para a fila'));
    assert.deepEqual(n, ['Larissa transferiu a conversa para a fila Em recuperação · quer o azul no 42']);
    assert.equal(ctx.fake.sent.length, sentBefore, 'mover de fila não manda mensagem para o cliente');

    // mesma fila, fila que não existe e conversa encerrada são recusadas
    assert.equal((await owner.post('/api/v1/conversations/c_rafael/transfer', { to: 'queue:rec' })).status, 409);
    assert.equal((await owner.post('/api/v1/conversations/c_rafael/transfer', { to: 'queue:nao-existe' })).status, 404);
    assert.equal((await owner.post('/api/v1/conversations/c_fernanda_meias/transfer', { to: 'queue:novos' })).status, 409);

    // de "antigos" para "novos": a reativação agendada sai, o follow-up de 24 h entra; a resposta "na hora" não dispara
    assert.equal(pending('c_patricia').length, 1);
    assert.equal((await owner.post('/api/v1/conversations/c_patricia/transfer', { to: 'queue:novos' })).status, 200);
    assert.deepEqual(pending('c_patricia').map((j) => j.payload.action), ['ai_followup']);
    assert.equal(conv('c_patricia').queueKey, 'novos');
    assert.equal(ctx.fake.sent.length, sentBefore);
  } finally { await ctx.stop(); }
});

test('transferir para fila que chama a equipe: vale a regra da fila (distribui para quem atende ou fica aguardando)', async () => {
  const { ctx, d, owner, bia, conv, pending } = await setup();
  try {
    // Bia atende só "novos"; Tiago atende todas
    await owner.patch('/api/v1/team/members/u_bia', { perms: { queues: ['novos'] } });

    // Bia passa a conversa dela para a fila VIP (chama a equipe na hora, automática): vai para o Tiago e some para ela
    assert.equal(conv('c_marcos').assignedTo, 'u_bia');
    const r = await bia.post('/api/v1/conversations/c_marcos/transfer', { to: 'queue:vip', note: 'cliente antigo' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(conv('c_marcos').queueKey, 'vip');
    assert.equal(conv('c_marcos').assignedTo, 'u_tiago');
    assert.equal((await bia.get('/api/v1/conversations/c_marcos')).status, 404);
    // e ela não move de novo o que já não é dela
    assert.equal((await bia.post('/api/v1/conversations/c_marcos/transfer', { to: 'queue:novos' })).status, 404);

    // fila VIP em "quem puxar primeiro": a conversa fica aguardando e a etapa antiga (cupom) é cancelada
    const vip = d.repos.queues.getByKey(T, 'vip')!;
    d.repos.queues.update({ ...vip, handoff: 'pull' });
    assert.equal(pending('c_juliana').length, 1);
    const w = await owner.post('/api/v1/conversations/c_juliana/transfer', { to: 'queue:vip' });
    assert.equal(w.status, 200, JSON.stringify(w.body));
    assert.equal(w.body.waiting, true);
    assert.equal(conv('c_juliana').assignedTo, 'waiting');
    assert.equal(pending('c_juliana').length, 0);
    const det = await owner.get('/api/v1/conversations/c_juliana');
    assert.equal(det.body.queues.find((q: any) => q.key === 'vip').hint, 'Aguarda a equipe');
  } finally { await ctx.stop(); }
});

test('ficha: escolher o fluxo da conversa e ver a linha do tempo dos fluxos por onde o cliente passou', async () => {
  const { ctx, owner, bia, conv, pending, notices } = await setup();
  try {
    // a ficha traz o fluxo atual, as opções (com as etapas) e a linha do tempo (mais recente primeiro)
    const det = (await owner.get('/api/v1/conversations/c_rafael')).body;
    assert.equal(det.flow.current.key, 'novos');
    assert.equal(det.flow.can, true);
    const rec = det.flow.options.find((o: any) => o.key === 'rec');
    assert.deepEqual(rec.steps, ['24 h · Follow-up 1', '48 h · Follow-up 2 com cupom', '72 h · Passar para a equipe']);
    assert.equal(rec.can, true);

    // envia para o fluxo de recuperação com recado: segue as etapas, sem mensagem na hora
    const sentBefore = ctx.fake.sent.length;
    const r = await owner.post('/api/v1/conversations/c_rafael/flow', { queue: 'rec', note: 'volta na sexta' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.flow.current.key, 'rec');
    assert.equal(r.body.flow.running, true);
    assert.equal(r.body.flow.next.label, 'Follow-up 1');
    assert.equal(conv('c_rafael').queueKey, 'rec');
    assert.equal(pending('c_rafael').length, 3);
    assert.ok(notices('c_rafael').includes('Larissa enviou a conversa para o fluxo Em recuperação · volta na sexta'));
    assert.equal(ctx.fake.sent.length, sentBefore);
    // linha do tempo: o fluxo novo no topo (atual), com quem enviou
    const tl = r.body.flow.journey;
    assert.equal(tl[0].key, 'rec'); assert.equal(tl[0].current, true);
    assert.equal(tl[0].detail, 'enviada por Larissa');
    assert.match(tl[0].when, /^\d\d\/\d\d às \d\d:\d\d$/);
    // o mesmo fluxo com etapas pendentes não recomeça
    assert.equal((await owner.post('/api/v1/conversations/c_rafael/flow', { queue: 'rec' })).status, 409);
    const again = (await owner.get('/api/v1/conversations/c_rafael')).body.flow.options.find((o: any) => o.key === 'rec');
    assert.equal(again.can, false); assert.equal(again.reason, 'A conversa já está neste fluxo');

    // etapas terminaram: o mesmo fluxo recomeça
    ctx.app.deps.repos.jobs.cancelForConversation('t_aurora', 'c_rafael');
    const re = await owner.post('/api/v1/conversations/c_rafael/flow', { queue: 'rec' });
    assert.equal(re.status, 200, JSON.stringify(re.body));
    assert.ok(notices('c_rafael').includes('Larissa recomeçou o fluxo Em recuperação'));
    assert.equal(pending('c_rafael').length, 3);

    // venda confirmada não volta para o fluxo de recuperação; atendente não mexe na conversa de outra pessoa
    assert.equal((await owner.post('/api/v1/conversations/c_diego/flow', { queue: 'rec' })).status, 409);
    await owner.post('/api/v1/conversations/c_juliana/transfer', { to: 'u_tiago' });
    assert.equal((await bia.post('/api/v1/conversations/c_juliana/flow', { queue: 'novos' })).status, 404);
    assert.equal((await owner.post('/api/v1/conversations/c_rafael/flow', { queue: 'nao-existe' })).status, 404);
  } finally { await ctx.stop(); }
});
