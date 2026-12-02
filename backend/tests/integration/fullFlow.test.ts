import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { TIME } from '../../src/domain/time';

/**
 * Fluxo completo exigido pelo SPEC: webhook de mensagem → cliente identificado/criado → fila → resposta da IA enviada
 * pelo gateway → sem resposta → job de follow-up → mensagem → venda → baixa de estoque → recovered → relatório
 * atualizado → lead contado/fatura.
 */
test('fluxo completo de recuperação ponta a ponta', async () => {
  const t = await startTestApp();
  try {
    const c = t.client();
    // cadastro da loja + onboarding
    const reg = await c.post('/api/v1/auth/register', { storeName: 'Loja Teste', ownerName: 'Maria Dona', email: 'maria@teste.com', phone: '(85) 99999-0000', password: 'Senha@1234', acceptTerms: true });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    c.token = reg.body.accessToken;
    assert.ok(c.cookies.rf_refresh && c.cookies.rf_csrf, 'cookies de sessão');
    assert.equal((await c.put('/api/v1/onboarding', { planId: 'start', estimatedLeads: 250, step: 'chip' })).body.planId, 'start');
    // produto
    const prod = await c.post('/api/v1/products', { name: 'Runner Pro preto 38', sku: 'RP-38-PT', priceCents: 34990, stock: 3 });
    assert.equal(prod.status, 201);
    // conecta o chip pela Evolution API (fake) através do adaptador real
    const inst = await c.post('/api/v1/whatsapp/instance');
    assert.equal(inst.body.status, 'qr_pending');
    assert.ok(inst.body.qr?.startsWith('data:image/'));
    assert.equal(inst.body.qrExpiresIn, 45);
    const instName = t.fake.requests.find((r) => r.path === '/instance/create') && [...t.fake.instances.keys()][0];
    await t.fake.connect(instName!, '5585991042280');
    assert.equal((await c.get('/api/v1/whatsapp/status')).body.status, 'connected');

    // 1) cliente manda mensagem → webhook
    const r1 = await t.fake.receive(instName!, '5585988124471', 'Oi! Vi o Runner Pro preto no Instagram, tem no 38?', 'Carla Mendes');
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    // cliente criado e lead contado
    const custs = await c.get('/api/v1/customers');
    assert.equal(custs.body.items.length, 1);
    assert.equal(custs.body.items[0].name, 'Carla Mendes');
    assert.equal((await c.get('/api/v1/me')).body.tenant.leads.used, 1);
    // fluxo padrão: citou produto do estoque = quer comprar → fila "Quer comprar celular"; IA respondeu pelo gateway
    let list = await c.get('/api/v1/conversations');
    const convId = list.body.items[0].id;
    assert.equal(list.body.items[0].queueLabel, 'Quer comprar celular');
    // texto da IA (a loja nova também tem áudios padrão: a saudação vai como áudio antes do texto)
    const sent1 = t.fake.sent.filter((s) => s.number === '5585988124471' && s.text);
    assert.equal(sent1.length, 1);
    assert.ok(t.fake.sent.some((s) => s.number === '5585988124471' && s.audio), 'áudio de saudação enviado');
    assert.match(sent1[0].text!, /Runner Pro preto 38.*2|3 unidades em estoque/);
    // mesmo número no mesmo mês não conta outro lead
    await t.fake.receive(instName!, '5585988124471', 'Qual o frete?', 'Carla Mendes');
    assert.equal((await c.get('/api/v1/me')).body.tenant.leads.used, 1);
    assert.equal(t.fake.sent.filter((s) => s.number === '5585988124471' && s.text).length, 2);

    // 2) cliente some por 3 h (sexta 17h, loja aberta) → varredura move para "Recuperação de venda"
    //    e o follow-up 1 (na hora) sai pelo WhatsApp no mesmo ciclo do worker
    t.clock.advance(3 * TIME.HOUR);
    const before = t.fake.sent.length;
    await t.app.worker.runOnce();
    let conv = await c.get(`/api/v1/conversations/${convId}`);
    if (process.env.DBG) console.log(JSON.stringify(conv.body).slice(0, 600), JSON.stringify(list.body.items));
    assert.equal(conv.body.recoveryStatus, 'in_recovery');
    assert.equal(t.app.deps.repos.queues.getByKey((await c.get('/api/v1/me')).body.tenant.id, conv.body.queue)!.name, 'Recuperação de venda');
    assert.ok(conv.body.messages.some((m: any) => m.kind === 'notice' && /Recuperação de venda/.test(m.text)));

    // 3) follow-up 1 registrado
    assert.equal(t.fake.sent.length, before + 1);
    const fu = conv.body.messages.find((m: any) => m.meta?.followup === 1);
    assert.ok(fu, 'follow-up 1 registrado');
    assert.equal(fu.label, 'IA · Follow-up 1');

    // 4) cliente responde e fecha
    await t.fake.receive(instName!, '5585988124471', 'Fechado! Manda o pix que já pago', 'Carla Mendes');
    assert.match(t.fake.sent[t.fake.sent.length - 1].text!, /pix/i);
    // o follow-up 2 agendado foi cancelado porque o cliente respondeu
    t.clock.advance(30 * TIME.HOUR);
    const beforeSkip = t.fake.sent.length;
    await t.app.worker.runOnce();
    assert.equal(t.fake.sent.length, beforeSkip);

    // relatório antes da venda
    const sumBefore = (await c.get('/api/v1/reports/summary?period=7d')).body;

    // 5) marca venda recuperada → baixa de estoque atômica + status + evento
    const sale = await c.post(`/api/v1/conversations/${convId}/mark-recovered`, { amountCents: 34990, items: [{ productId: prod.body.id, qty: 1 }], paymentMethod: 'Pix' });
    assert.equal(sale.status, 200, JSON.stringify(sale.body));
    assert.equal(sale.body.recoveryStatus, 'recovered');
    const p2 = (await c.get('/api/v1/products')).body.items[0];
    assert.equal(p2.stock, 2);
    const mov = (await c.get('/api/v1/inventory/movements')).body.items;
    assert.equal(mov[0].reason, 'sale'); assert.equal(mov[0].delta, -1);
    conv = await c.get(`/api/v1/conversations/${convId}`);
    assert.equal(conv.body.recoveryLabel, 'Recuperado com sucesso');
    assert.equal(conv.body.recoveredSale.amount, 'R$ 349,90');
    // não pode marcar duas vezes
    assert.equal((await c.post(`/api/v1/conversations/${convId}/mark-recovered`, { amountCents: 100 })).status, 409);

    // 6) relatório atualizado
    const sumAfter = (await c.get('/api/v1/reports/summary?period=7d')).body;
    assert.equal(sumAfter.raw.sales, sumBefore.raw.sales + 1);
    assert.equal(sumAfter.raw.revenueCents, sumBefore.raw.revenueCents + 34990);
    assert.ok(sumAfter.raw.recoveryEntered >= 1 && sumAfter.raw.engaged >= 1);
    const rec = (await c.get('/api/v1/reports/recovered-sales')).body.items;
    assert.equal(rec[0].customer, 'Carla Mendes'); assert.equal(rec[0].byAi, true);
    const cust = (await c.get(`/api/v1/customers/${conv.body.customer.id}`)).body;
    assert.equal(cust.segment, 'rec'); assert.equal(cust.total, 'R$ 349,90');

    // 7) lead contado e fatura: passa do limite do Start (300) com política de cobrar extra
    const tenantId = (await c.get('/api/v1/me')).body.tenant.id;
    t.app.deps.repos.invoices.insert({ id: 'inv_test', tenantId, period: '2026-11', planLabel: 'Start', leads: 1, amountCents: 9700, method: 'Pix', dueDate: t.clock.now() + TIME.DAY, status: 'pending', paidAt: null, createdAt: t.clock.now() });
    for (let k = 0; k < 300; k++) t.app.deps.repos.stats.addLead(tenantId, '2026-11', `fake-${k}`, t.clock.now());
    await t.fake.receive(instName!, '5585900000001', 'Oi', 'Novo Cliente');
    const inv = (await c.get('/api/v1/billing/invoices')).body.items.find((i: any) => i.id === 'inv_test');
    assert.equal(inv.amountCents, 9700 + 2 * 40, 'R$ 97 + 2 leads extras (302 de 300) a R$ 0,40');
    // política "pausar a IA": novo lead acima do limite não recebe resposta automática
    await c.put('/api/v1/billing/overage-policy', { policy: 'pause_ai' });
    const sentBefore = t.fake.sent.length;
    await t.fake.receive(instName!, '5585900000002', 'Oi', 'Outro Cliente');
    assert.equal(t.fake.sent.length, sentBefore);
  } finally { await t.stop(); }
});
