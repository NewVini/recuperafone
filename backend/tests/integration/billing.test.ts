import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, Client } from '../helpers/testApp';
import { FakeLastlinkServer } from '../../src/infrastructure/billing/FakeLastlinkServer';
import { runBilling } from '../../src/application/billing/engine';
import { saveLastlinkState, lastlinkState } from '../../src/application/billing/config';
import { quote, validDocument, couponProblem, commissionFor, DEFAULT_BILLING, type Coupon, type Affiliate } from '../../src/domain/billing';

const DAY = 86_400_000;
const CPF = '52998224725'; // CPF válido de exemplo

async function setup() {
  const ll = await new FakeLastlinkServer().start();
  const ctx = await startTestApp({ seed: true, env: { LASTLINK_API_URL: ll.url, LASTLINK_CLIENT_ID: ll.clientId, LASTLINK_CLIENT_SECRET: ll.clientSecret } });
  const admin = ctx.client(); await admin.login('admin@recuperafone.com', 'Admin@2026');
  return { ll, ctx, admin, d: ctx.app.deps, stop: async () => { await ctx.stop(); await ll.stop(); } };
}

/** Loja nova (cadastro): começa em teste grátis; volta o cliente logado como dona. */
async function newStore(ctx: Awaited<ReturnType<typeof setup>>['ctx'], email: string, ref?: string) {
  const c = ctx.client();
  const r = await c.post('/api/v1/auth/register', { storeName: 'Loja Teste', ownerName: 'Dona Teste', email, phone: '+5511988887777', password: 'Senha@Forte2026', acceptTerms: true, ...(ref ? { ref } : {}) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  c.token = r.body.accessToken;
  const me = await c.get('/api/v1/me');
  return { c, tenantId: me.body.tenant.id as string };
}

test('regras: período, desconto do Pix, cupom (piso de R$ 5), CPF/CNPJ e comissão', () => {
  const cfg = { periods: [{ months: 1 as const, discountPct: 0 }, { months: 12 as const, discountPct: 20 }], pixDiscountPct: 5 };
  assert.equal(quote(24700, cfg, 1, 'card', DEFAULT_BILLING).totalCents, 24700);
  assert.equal(quote(24700, cfg, 1, 'pix', DEFAULT_BILLING).totalCents, 23465, '5% no Pix');
  const anual = quote(24700, cfg, 12, 'pix', DEFAULT_BILLING);
  assert.equal(anual.baseCents, 296400); assert.equal(anual.periodDiscountCents, 59280); assert.equal(anual.totalCents, 225264);
  const c: Coupon = { id: 'c', code: 'BEMVINDO', kind: 'percent', value: 50, duration: 'once', durationCycles: null, methods: 'any', planIds: [], validFrom: null, validUntil: null, maxRedemptions: null, redemptions: 0, active: true, note: '', lastlink: {}, createdAt: 0 };
  assert.equal(quote(24700, cfg, 1, 'card', DEFAULT_BILLING, c, 0).totalCents, 12350);
  assert.equal(quote(24700, cfg, 1, 'card', DEFAULT_BILLING, c, 1).totalCents, 24700, '"once" só no primeiro ciclo');
  assert.equal(quote(600, cfg, 1, 'card', DEFAULT_BILLING, { ...c, kind: 'fixed', value: 9000 }).totalCents, 500, 'nunca abaixo de R$ 5');
  assert.equal(couponProblem({ ...c, methods: 'pix' }, { planId: 'cresc', method: 'card', now: 0 }), 'Este cupom vale só no Pix');
  assert.equal(couponProblem({ ...c, maxRedemptions: 1, redemptions: 1 }, { planId: 'cresc', method: 'pix', now: 0 }), 'Este cupom já atingiu o limite de usos');
  assert.equal(validDocument('529.982.247-25'), CPF); assert.equal(validDocument('111.111.111-11'), null); assert.equal(validDocument('11.222.333/0001-81'), '11222333000181');
  const a: Affiliate = { id: 'a', code: 'ana', name: 'Ana', email: null, phone: null, document: null, pixKey: null, commissionPct: 20, commissionDuration: 'months', commissionMonths: 2, active: true, clicks: 0, note: '', createdAt: 0 };
  assert.deepEqual(commissionFor(a, 24700, 0), { pct: 20, amountCents: 4940 });
  assert.equal(commissionFor(a, 24700, 2), null, 'acabou o prazo da comissão');
});

test('admin: planos com períodos e Pix, sincroniza com a Lastlink (ofertas, preços, cupons) e mostra o webhook do painel', async () => {
  const { ll, admin, d, stop } = await setup();
  try {
    const p = await admin.put('/api/v1/admin/plans/cresc', { periods: [{ months: 1, discountPct: 0 }, { months: 3, discountPct: 5 }, { months: 12, discountPct: 20 }], pixDiscountPct: 10, features: ['IA no WhatsApp', 'Flow builder'] });
    assert.equal(p.status, 200, JSON.stringify(p.body));
    assert.deepEqual(p.body.periods.map((x: any) => x.months), [1, 3, 12]);
    const novo = await admin.post('/api/v1/admin/plans', { name: 'Pro Max', priceCents: 99700, leadCap: 8000, extraCents: 25, periods: [{ months: 1, discountPct: 0 }] });
    assert.equal(novo.status, 200, JSON.stringify(novo.body)); assert.equal(novo.body.id, 'pro-max');
    assert.equal((await admin.post('/api/v1/admin/coupons', { code: 'bem vindo', kind: 'percent', value: 30, duration: 'once', methods: 'any' })).status, 200);

    const test1 = await admin.post('/api/v1/admin/billing/lastlink/test', {});
    assert.equal(test1.status, 200, JSON.stringify(test1.body));
    const sync = await admin.post('/api/v1/admin/billing/lastlink/sync', {});
    assert.equal(sync.status, 200, JSON.stringify(sync.body));
    const cresc = d.repos.billing.planConfig('cresc')!;
    assert.ok(cresc.lastlink.offerId && cresc.lastlink.checkoutUrl?.startsWith('https://lastlink.com/p/'));
    assert.equal(ll.products[0].hasImage, true, 'logo do checkout enviada');
    const offer = ll.offers.find((o) => o.offerId === cresc.lastlink.offerId)!;
    assert.equal(offer.billingType, 'SUBSCRIPTION');
    assert.deepEqual(offer.plans.filter((x: any) => x.active).map((x: any) => [x.recurrenceMonths, x.amount]), [[1, 24700], [3, 70395], [12, 237120]], 'cartão: preço por período');
    assert.equal(cresc.lastlink.pixPlans!['1'].amount, 22230, 'Pix: 10% de desconto');
    assert.ok(ll.coupons.some((c) => c.code === 'BEMVINDO' && c.couponTypeId === 2 && c.amount === 30), 'cupom espelhado');
    // preço mudou: plano novo na oferta e o antigo desativado
    await admin.put('/api/v1/admin/plans/cresc', { priceCents: 25700 });
    await admin.post('/api/v1/admin/billing/lastlink/sync', {});
    assert.deepEqual(offer.plans.filter((x: any) => x.active && x.recurrenceMonths === 1).map((x: any) => x.amount), [25700]);
    const st = await admin.get('/api/v1/admin/billing/lastlink');
    assert.match(st.body.platformWebhookUrl, /\/api\/v1\/webhooks\/lastlink\/platform\/[\w-]{20,}$/);
    assert.equal(st.body.configured, true); assert.equal(st.body.source, 'env');
    assert.equal(JSON.stringify(st.body).includes(ll.clientSecret), false, 'nunca expõe o segredo');
    // loja não mexe no admin
    const owner = new Client(admin.base); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    assert.equal((await owner.get('/api/v1/admin/plans')).status, 403);
  } finally { await stop(); }
});

test('Pix: loja escolhe plano com cupom, paga o Pix (webhook assinado), assinatura renova e o próximo Pix sai sozinho', async () => {
  const { ll, ctx, admin, d, stop } = await setup();
  try {
    await admin.put('/api/v1/admin/plans/cresc', { periods: [{ months: 1, discountPct: 0 }], pixDiscountPct: 10 });
    await admin.post('/api/v1/admin/coupons', { code: 'METADE', kind: 'percent', value: 50, duration: 'once', methods: 'pix' });
    await admin.post('/api/v1/admin/billing/lastlink/sync', {});
    // webhook da API (em produção é cadastrado pela sincronização com HTTPS público)
    const secret = 'whsec_teste';
    saveLastlinkState(d, { webhookId: 'wh1', webhookSecretEnc: d.cipher.encrypt(secret) });
    ll.webhooks.push({ id: 'wh1', url: `${ctx.base}/api/v1/webhooks/lastlink`, events: ['pix.paid', 'pix.refunded'], active: true, secret });
    ll.now = () => Math.floor(ctx.clock.now() / 1000);

    const { c, tenantId } = await newStore(ctx, 'pix@loja.com');
    assert.equal(d.repos.subscriptions.get(tenantId)!.status, 'trialing', 'loja nova em teste grátis');
    const trialEnd = d.repos.billing.sub(tenantId)!.trialEndsAt!;
    assert.ok(trialEnd > ctx.clock.now());
    const q = await c.post('/api/v1/billing/quote', { planId: 'cresc', months: 1, method: 'pix', couponCode: 'metade' });
    assert.equal(q.body.totalCents, 11115, '247 − 10% Pix − 50% cupom'); assert.equal(q.body.coupon.ok, true);
    assert.equal((await c.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'pix', document: '123.456.789-00' })).status, 400, 'CPF inválido');
    const ck = await c.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'pix', couponCode: 'METADE', document: '529.982.247-25' });
    assert.equal(ck.status, 200, JSON.stringify(ck.body));
    assert.ok(ck.body.invoice.pix.emv.startsWith('000201'), 'Pix copia e cola');
    const charge = ll.charges[0];
    assert.equal(charge.amount, 11115); assert.equal(charge.buyer.document, CPF); assert.equal(charge.externalReference, ck.body.invoice.id);

    // assinatura errada é recusada
    const bad = await ll.deliver(ll.webhooks[0], 'pix.paid', { chargeId: charge.chargeId }, { badSignature: true });
    assert.equal(bad.status, 401);
    const paid = await ll.pay(charge.chargeId);
    assert.equal(paid[0].status, 200, JSON.stringify(paid[0].body));
    assert.equal((await ll.pay(charge.chargeId))[0].body.duplicate, true, 'reentrega não duplica');
    let sub = d.repos.subscriptions.get(tenantId)!;
    assert.equal(sub.status, 'active'); assert.equal(sub.planId, 'cresc');
    assert.equal(sub.periodStart, trialEnd, 'pagou durante o teste: o período pago começa quando o teste acaba');
    const status = await c.get('/api/v1/billing/status');
    assert.equal(status.body.method, 'pix'); assert.equal(status.body.openInvoice, null);
    const free = await c.put('/api/v1/billing/plan', { planId: 'escala' });
    assert.equal(free.status, 409, 'quem paga não troca de plano sem passar pelo checkout');
    assert.equal(d.repos.subscriptions.get(tenantId)!.planId, 'cresc');
    assert.equal(d.repos.billing.couponByCode('METADE')!.redemptions, 1);

    // 3 dias antes do vencimento: o motor gera o Pix do próximo ciclo (sem o cupom de 1º pagamento)
    ctx.clock.set(sub.periodEnd - 2 * DAY);
    await runBilling(d);
    assert.equal(ll.charges.length, 2);
    assert.equal(ll.charges[1].amount, 22230, 'próximo ciclo: só o desconto do Pix');
    // não pagou: vence, fica em atraso e depois a loja é suspensa (volta ao pagar)
    ctx.clock.set(sub.periodEnd + 15 * DAY);
    await runBilling(d);
    assert.equal(d.repos.subscriptions.get(tenantId)!.status, 'past_due');
    assert.equal(d.repos.tenants.get(tenantId)!.status, 'suspended');
    // pagou (conferência automática, sem webhook)
    ll.charges[1].status = 'PAID';
    ctx.clock.advance(3 * 60_000); // a conferência de cada Pix roda a cada ~2 min
    await runBilling(d);
    sub = d.repos.subscriptions.get(tenantId)!;
    assert.equal(sub.status, 'active'); assert.equal(d.repos.tenants.get(tenantId)!.status, 'active', 'reativada ao pagar');
  } finally { await stop(); }
});

test('cartão: checkout da Lastlink com src; webhooks do painel ativam, renovam, cancelam e estornam; afiliado ganha comissão', async () => {
  const { ll, ctx, admin, d, stop } = await setup();
  try {
    await admin.post('/api/v1/admin/billing/lastlink/sync', {});
    const aff = await admin.post('/api/v1/admin/affiliates', { name: 'Carla Indicações', code: 'carla', commissionPct: 25, commissionDuration: 'forever', pixKey: 'carla@pix.com' });
    assert.equal(aff.status, 200, JSON.stringify(aff.body));
    assert.match(aff.body.link, /\/r\/carla$/);
    // o link do afiliado conta o clique e leva ao cadastro com a indicação
    const go = await fetch(`${ctx.base}/r/carla`, { redirect: 'manual' });
    assert.equal(go.status, 302); assert.equal(go.headers.get('location'), '/app#/cadastro?ref=carla'); assert.match(go.headers.get('set-cookie') ?? '', /rf_ref=carla/);
    assert.equal(d.repos.billing.affiliateByCode('carla')!.clicks, 1);

    const { c, tenantId } = await newStore(ctx, 'cartao@loja.com', 'carla');
    assert.equal(d.repos.billing.sub(tenantId)!.affiliateId, aff.body.id);
    const ck = await c.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'card' });
    assert.equal(ck.status, 200, JSON.stringify(ck.body));
    const url = new URL(ck.body.redirectUrl);
    assert.equal(url.origin, 'https://lastlink.com'); assert.match(url.searchParams.get('src') ?? '', /^cs_/); assert.equal(url.searchParams.get('sck'), 'carla');

    const hook = (await admin.get('/api/v1/admin/billing/lastlink')).body.platformWebhookUrl.replace(/^https?:\/\/[^/]+/, ctx.base);
    const offerId = d.repos.billing.planConfig('cresc')!.lastlink.offerId;
    const ev = (Event: string, Id: string, extra: any = {}) => ({ Id, IsTest: false, Event, CreatedAt: new Date().toISOString(), Data: { Buyer: { Email: 'outro@email.com', Document: '529.982.247-25' }, Offer: { Id: offerId }, Plan: { Recurrency: 1, Amount: 247 }, Subscriptions: [{ Id: 'sub_ll_1' }], Utm: { Src: url.searchParams.get('src') }, Purchase: { PaymentId: `pay_${Id}`, Recurrency: 1, Price: { Value: 247 }, NextBilling: new Date(ctx.clock.now() + 30 * DAY).toISOString(), Payment: { PaymentMethod: 'credit_card' }, Parts: [{ PaymentMethod: 'credit_card', Card: { Brand: 'visa', LastDigits: '4242' } }] }, ...extra } });
    assert.equal((await ll.platform(hook.replace(/platform\/.+$/, 'platform/token-errado'), ev('Purchase_Order_Confirmed', 'e0'))).status, 404, 'URL sem o segredo é recusada');
    const r1 = await ll.platform(hook, ev('Purchase_Order_Confirmed', 'e1'));
    assert.equal(r1.body.result, 'paid', JSON.stringify(r1.body));
    assert.equal((await ll.platform(hook, ev('Purchase_Order_Confirmed', 'e1'))).body.duplicate, true);
    const sub = d.repos.subscriptions.get(tenantId)!;
    assert.equal(sub.status, 'active'); assert.equal(sub.cardLast4, '4242');
    assert.equal(d.repos.billing.sub(tenantId)!.method, 'card'); assert.equal(d.repos.billing.sub(tenantId)!.providerRef, 'sub_ll_1');
    // renovação (sem src: acha pela assinatura da Lastlink)
    const r2 = await ll.platform(hook, ev('Recurrent_Payment', 'e2', { Utm: {} }));
    assert.equal(r2.body.result, 'paid');
    const coms = d.repos.billing.commissions({ affiliateId: aff.body.id });
    assert.equal(coms.length, 2); assert.equal(coms[0].amountCents, 6175, '25% de R$ 247');
    // estorno: fatura estornada, comissão cancelada, assinatura cai
    const r3 = await ll.platform(hook, ev('Payment_Refund', 'e3', { Purchase: { PaymentId: 'pay_e2' } }));
    assert.equal(r3.body.result, 'refunded');
    assert.equal(d.repos.subscriptions.get(tenantId)!.status, 'canceled');
    assert.equal(d.repos.billing.commissions({ affiliateId: aff.body.id, status: 'canceled' }).length, 1);
    // repasse ao afiliado
    const pay = await admin.post(`/api/v1/admin/affiliates/${aff.body.id}/payout`, { note: 'Pix 26/11' });
    assert.equal(pay.body.paid, 1);
    const det = await admin.get(`/api/v1/admin/affiliates/${aff.body.id}`);
    assert.equal(det.body.stores.length, 1); assert.equal(det.body.commissions.filter((x: any) => x.status === 'paid').length, 1);
    // métricas e eventos
    const m = await admin.get('/api/v1/admin/billing/metrics');
    assert.equal(m.status, 200); assert.ok(m.body.events.some((e: any) => e.type === 'Payment_Refund'));
    assert.ok(lastlinkState(d).platformToken);
  } finally { await stop(); }
});

test('admin: assinaturas (estender, trocar plano, cancelar, reativar) e ajustes do SaaS', async () => {
  const { ctx, admin, d, stop } = await setup();
  try {
    const { tenantId } = await newStore(ctx, 'admin@loja.com');
    const list = await admin.get('/api/v1/admin/subscriptions?status=trialing');
    assert.ok(list.body.items.some((x: any) => x.tenantId === tenantId));
    const ext = await admin.post(`/api/v1/admin/subscriptions/${tenantId}`, { action: 'extend', days: 30 });
    assert.equal(ext.status, 200, JSON.stringify(ext.body)); assert.equal(ext.body.status, 'active');
    assert.equal((await admin.post(`/api/v1/admin/subscriptions/${tenantId}`, { action: 'change_plan', planId: 'escala', periodMonths: 12 })).body.planId, 'escala');
    assert.equal((await admin.post(`/api/v1/admin/subscriptions/${tenantId}`, { action: 'cancel', immediately: true })).body.status, 'canceled');
    assert.equal((await admin.post(`/api/v1/admin/subscriptions/${tenantId}`, { action: 'reactivate' })).body.status, 'active');
    const s = await admin.put('/api/v1/admin/billing/settings', { trialDays: 14, pixDiscountPct: 8, autoSuspend: false });
    assert.equal(s.body.trialDays, 14); assert.equal(s.body.autoSuspend, false);
    assert.equal((await admin.put('/api/v1/admin/billing/lastlink/credentials', { clientId: 'x', clientSecret: 'y' })).status, 400);
    // lojas antigas (sem registro de cobrança) não são mexidas pelo motor
    await runBilling(d);
    assert.equal(d.repos.subscriptions.get('t_aurora')!.status, 'active');
  } finally { await stop(); }
});
