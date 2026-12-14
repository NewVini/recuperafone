import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, type TestCtx } from '../helpers/testApp';

const T = 't_aurora';
const INST = 'rf-t_aurora';
const MARK = 'Novidade Aurora';
const br = (iso: string) => Date.parse(iso + '-03:00');
const digits = (s: string) => s.replace(/\D/g, '');

async function setup() {
  const ctx = await startTestApp({ seed: true });
  // sábado 10h: as conversas do seed são de sexta (ninguém "no meio de uma conversa")
  ctx.clock.set(br('2026-11-21T10:00:00'));
  const d = ctx.app.deps;
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
  return { ctx, d, owner, bia };
}
/** mensagens do disparo que saíram pelo WhatsApp (o worker também roda filas e follow-ups) */
const blasts = (ctx: TestCtx) => ctx.fake.sent.filter((m) => m.text?.includes(MARK));
const run = (ctx: TestCtx) => ctx.app.worker.runOnce();

test('disparos: só a dona monta; público sem quem saiu nem contato só do histórico do celular', async () => {
  const { ctx, d, owner, bia } = await setup();
  try {
    assert.equal((await bia.get('/api/v1/campaigns')).status, 403);
    assert.equal((await bia.post('/api/v1/campaigns', { name: 'x' })).status, 403);
    assert.equal((await bia.post('/api/v1/campaigns/audience', {})).status, 403);

    const rows = d.repos.campaigns.audience(T).filter((r) => r.conversationId);
    const [imp, out] = rows;
    const conv = d.repos.conversations.get(T, imp!.conversationId!)!; conv.importedAt = ctx.clock.now(); d.repos.conversations.update(conv);
    // a atendente tira da lista, mas só a dona devolve (consentimento do cliente)
    assert.equal((await bia.put(`/api/v1/customers/${out!.customer.id}/opt-out`, { out: true })).status, 200);
    assert.equal((await bia.put(`/api/v1/customers/${out!.customer.id}/opt-out`, { out: false })).status, 403);
    assert.ok((await owner.get(`/api/v1/customers/${out!.customer.id}`)).body.optOutAt, 'ficha mostra que não recebe');

    const pv = await owner.post('/api/v1/campaigns/audience', {});
    assert.equal(pv.status, 200, JSON.stringify(pv.body));
    const ex = Object.fromEntries(pv.body.excluded.map((e: any) => [e.key, e.count]));
    assert.equal(ex.imported, 1); assert.equal(ex.optOut, 1);
    assert.ok(ex.noConversation > 0, 'cliente sem conversa com a loja fica de fora');
    assert.equal(pv.body.count, rows.length - 2);
    assert.ok(pv.body.estimateDays >= 1);

    // filtro por segmento diminui o público
    const rec = await owner.post('/api/v1/campaigns/audience', { audience: { segments: ['rec'] } });
    assert.ok(rec.body.count > 0 && rec.body.count < pv.body.count);

    // prévia: versões e trechos sorteados, nome do cliente, aviso de SAIR
    const rs = await owner.post('/api/v1/campaigns/render', { messages: ['{Oi|Olá} {nome}! ' + MARK] });
    assert.equal(rs.body.samples.length, 3);
    for (const smp of rs.body.samples) { assert.match(smp.text, /SAIR/); assert.doesNotMatch(smp.text, /[{}]/); }

    // rascunho sem mensagem não começa; campo desconhecido é recusado
    const empty = await owner.post('/api/v1/campaigns', {});
    assert.equal(empty.status, 201); assert.equal(empty.body.status, 'draft');
    const st = await owner.post(`/api/v1/campaigns/${empty.body.id}/start`);
    assert.equal(st.status, 400); assert.match(st.body.error.message, /Escreva/);
    assert.equal((await owner.post('/api/v1/campaigns', { foo: 1 })).status, 400);
    // ritmo fora dos limites é puxado para dentro
    const fast = await owner.patch(`/api/v1/campaigns/${empty.body.id}`, { pace: { dailyLimit: 9999, gapMinS: 1 } });
    assert.equal(fast.body.pace.dailyLimit, 300); assert.equal(fast.body.pace.gapMinS, 45);
  } finally { await ctx.stop(); }
});

test('disparos: um por vez no ritmo, limite do dia por chip, respostas, SAIR, pausa, cancelamento', async () => {
  const { ctx, d, owner } = await setup();
  try {
    const c = await owner.post('/api/v1/campaigns', {
      name: 'Capinhas', messages: ['{Oi|Olá} {nome}! ' + MARK + ': capinhas com 20% de desconto.', 'Oi {nome}, tudo bem? ' + MARK + ' chegou, quer ver?'],
      pace: { dailyLimit: 5, gapMinS: 45, gapMaxS: 60, windowStart: 9 * 60, windowEnd: 18 * 60, days: [0, 1, 2, 3, 4, 5, 6] },
    });
    assert.equal(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    const started = await owner.post(`/api/v1/campaigns/${id}/start`);
    assert.equal(started.status, 200, JSON.stringify(started.body));
    assert.equal(started.body.status, 'running');
    const total = started.body.stats.total;
    assert.ok(total > 10);
    assert.equal((await owner.patch(`/api/v1/campaigns/${id}`, { name: 'x' })).status, 409, 'enviando: pausa antes de mudar');
    assert.equal((await owner.post(`/api/v1/campaigns/${id}/start`)).status, 409);

    // primeira volta: uma mensagem só (um chip), e o próximo envio só depois do intervalo
    await run(ctx);
    assert.equal(blasts(ctx).length, 1);
    const first = blasts(ctx)[0]!;
    assert.match(first.text!, /SAIR/);
    assert.doesNotMatch(first.text!, /[{}]/);
    let cur = (await owner.get(`/api/v1/campaigns/${id}`)).body;
    assert.equal(cur.stats.sent, 1); assert.equal(cur.stats.sentToday, 1);
    assert.ok(cur.nextAt - ctx.clock.now() >= 45_000, 'espera o intervalo mínimo');
    await run(ctx);
    assert.equal(blasts(ctx).length, 1, 'antes do intervalo nada sai');

    // até o limite do dia (5 por chip)
    for (let i = 0; i < 8; i++) { ctx.clock.advance(16 * 60_000); await run(ctx); }
    assert.equal(blasts(ctx).length, 5);
    cur = (await owner.get(`/api/v1/campaigns/${id}`)).body;
    assert.match(cur.waitReason, /Limite do dia/);
    assert.equal(cur.stats.sentToday, 5);
    // ninguém recebeu duas vezes
    assert.equal(new Set(blasts(ctx).map((m) => m.number)).size, 5);

    // respostas: uma pergunta (segue o fluxo normal), outra pede para sair
    const phoneOf = (n: string) => d.repos.customers.all(T).find((x) => digits(x.phone) === digits(n))!;
    const [a, b] = blasts(ctx);
    const ca = phoneOf(a!.number); const cb = phoneOf(b!.number);
    await ctx.fake.receive(INST, digits(ca.phone), 'Tem pra iPhone 13?', ca.name);
    const before = ctx.fake.sent.length;
    const r = await ctx.fake.receive(INST, digits(cb.phone), 'SAIR', cb.name);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.ok(d.repos.customers.get(T, cb.id)!.optOutAt, 'saiu da lista');
    const after = ctx.fake.sent.slice(before);
    assert.equal(after.length, 1, 'só a confirmação (a IA não responde o SAIR)');
    assert.match(after[0]!.text!, /não vai mais receber|tiramos você da lista/);
    cur = (await owner.get(`/api/v1/campaigns/${id}`)).body;
    assert.ok(cur.stats.replied >= 2, JSON.stringify(cur.stats));
    assert.equal(cur.stats.optedOut, 1);

    // domingo: a loja está fechada (horário da loja vale também para disparos)
    ctx.clock.set(br('2026-11-22T10:00:00'));
    await run(ctx);
    assert.equal(blasts(ctx).length, 5);
    cur = (await owner.get(`/api/v1/campaigns/${id}`)).body;
    assert.match(cur.waitReason, /Loja fechada/);
    assert.ok(cur.nextAt >= br('2026-11-23T08:00:00'));

    // segunda: novo dia, volta a mandar
    ctx.clock.set(br('2026-11-23T10:00:00'));
    await run(ctx);
    assert.equal(blasts(ctx).length, 6);
    cur = (await owner.get(`/api/v1/campaigns/${id}`)).body;
    assert.equal(cur.stats.sentToday, 1);

    // pausa: nada sai; muda a mensagem; volta devagar
    assert.equal((await owner.post(`/api/v1/campaigns/${id}/pause`)).body.status, 'paused');
    ctx.clock.advance(20 * 60_000); await run(ctx);
    assert.equal(blasts(ctx).length, 6);
    const ed = await owner.patch(`/api/v1/campaigns/${id}`, { messages: ['Oi {nome}! ' + MARK + ' (nova versão)'] });
    assert.equal(ed.status, 200, JSON.stringify(ed.body));
    assert.equal((await owner.patch(`/api/v1/campaigns/${id}`, { audience: { segments: ['rec'] } })).status, 409, 'público já foi escolhido');
    const res = await owner.post(`/api/v1/campaigns/${id}/resume`);
    assert.equal(res.body.status, 'running');
    assert.ok(res.body.nextAt >= ctx.clock.now() + 45_000);
    await run(ctx);
    assert.equal(blasts(ctx).length, 6, 'retomou, mas espera o intervalo');
    ctx.clock.advance(61_000); await run(ctx);
    assert.equal(blasts(ctx).length, 7);
    assert.match(blasts(ctx)[6]!.text!, /nova versão/);

    // quem pediu para sair não recebe de novo, nem num disparo novo
    const pv = await owner.post('/api/v1/campaigns/audience', {});
    assert.ok(pv.body.excluded.some((e: any) => e.key === 'optOut'));
    assert.ok(pv.body.excluded.some((e: any) => e.key === 'recent'), 'quem recebeu há poucos dias fica de fora');

    // cancela: o que faltava fica de fora; dá para duplicar e apagar
    assert.equal((await owner.del(`/api/v1/campaigns/${id}`)).status, 409, 'cancela antes de apagar');
    const cn = await owner.post(`/api/v1/campaigns/${id}/cancel`);
    assert.equal(cn.body.status, 'canceled');
    assert.equal(cn.body.stats.pending, 0);
    assert.equal(cn.body.stats.sent, 7);
    assert.equal(cn.body.stats.skipped, total - 7);
    ctx.clock.advance(20 * 60_000); await run(ctx);
    assert.equal(blasts(ctx).length, 7);
    const dup = await owner.post(`/api/v1/campaigns/${id}/duplicate`);
    assert.equal(dup.status, 201); assert.equal(dup.body.status, 'draft'); assert.deepEqual(dup.body.messages, ed.body.messages);
    assert.equal((await owner.del(`/api/v1/campaigns/${id}`)).status, 200);
    const list = (await owner.get('/api/v1/campaigns')).body;
    assert.deepEqual(list.items.map((x: any) => x.id), [dup.body.id]);
  } finally { await ctx.stop(); }
});

test('disparos: SAIR de quem não recebeu disparo segue o atendimento normal; fora da janela espera', async () => {
  const { ctx, d, owner } = await setup();
  try {
    const cu = d.repos.campaigns.audience(T).find((r) => r.conversationId)!.customer;
    const before = ctx.fake.sent.length;
    await ctx.fake.receive(INST, digits(cu.phone), 'sair', cu.name);
    assert.equal(d.repos.customers.get(T, cu.id)!.optOutAt, null);
    assert.ok(ctx.fake.sent.length > before, 'a IA respondeu normalmente');

    // janela das 11h às 13h: às 10h espera
    const c = await owner.post('/api/v1/campaigns', { messages: [MARK], pace: { windowStart: 11 * 60, windowEnd: 13 * 60, days: [6] } });
    await owner.post(`/api/v1/campaigns/${c.body.id}/start`);
    await run(ctx);
    assert.equal(blasts(ctx).length, 0);
    const cur = (await owner.get(`/api/v1/campaigns/${c.body.id}`)).body;
    assert.match(cur.waitReason, /Fora do horário/);
    assert.ok(cur.nextAt >= br('2026-11-21T11:00:00'));
    // chip desconectado: espera e diz por quê
    const chip = d.repos.instances.getByTenant(T)!; d.repos.instances.upsert({ ...chip, status: 'disconnected' });
    ctx.clock.set(br('2026-11-21T11:30:00')); await run(ctx);
    assert.equal(blasts(ctx).length, 0);
    assert.match((await owner.get(`/api/v1/campaigns/${c.body.id}`)).body.waitReason, /desconectado/);
    d.repos.instances.upsert({ ...chip, status: 'connected' });
    ctx.clock.advance(11 * 60_000); await run(ctx);
    assert.equal(blasts(ctx).length, 1);
  } finally { await ctx.stop(); }
});
