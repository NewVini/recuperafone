/**
 * Demonstração da cobrança (para prints e QA): sobe o Recuperafone com dados de exemplo e a Lastlink SIMULADA, e
 * povoa planos, cupons, afiliados e lojas em várias situações (Pix pago, cartão pago, Pix em aberto, em teste,
 * cancelando, em atraso). Nada vai para a Lastlink real.  Uso: npx tsx scripts/billing-demo.ts
 */
import { startTestApp } from '../backend/tests/helpers/testApp';
import { FakeLastlinkServer } from '../backend/src/infrastructure/billing/FakeLastlinkServer';
import { saveLastlinkState } from '../backend/src/application/billing/config';

const ll = await new FakeLastlinkServer().start();
const ctx = await startTestApp({ seed: true, env: { LASTLINK_API_URL: ll.url, LASTLINK_CLIENT_ID: ll.clientId, LASTLINK_CLIENT_SECRET: ll.clientSecret } });
const d = ctx.app.deps;
const admin = ctx.client(); await admin.login('admin@recuperafone.com', 'Admin@2026');
const must = (r: { status: number; body: any }, what: string) => { if (r.status >= 300) throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
const DAY = 86_400_000;

// planos e regras
must(await admin.put('/api/v1/admin/plans/start', { periods: [{ months: 1, discountPct: 0 }, { months: 12, discountPct: 15 }], features: ['IA no WhatsApp', '1 atendente', 'Recuperação automática'] }), 'start');
must(await admin.put('/api/v1/admin/plans/cresc', { periods: [{ months: 1, discountPct: 0 }, { months: 3, discountPct: 5 }, { months: 12, discountPct: 20 }], pixDiscountPct: 10, features: ['Flow builder', 'Cupons automáticos', '3 atendentes', 'Áudios da IA'] }), 'cresc');
must(await admin.put('/api/v1/admin/plans/escala', { periods: [{ months: 1, discountPct: 0 }, { months: 6, discountPct: 10 }, { months: 12, discountPct: 20 }], features: ['Até 3 chips', 'API', 'Atendentes ilimitados'] }), 'escala');
must(await admin.post('/api/v1/admin/coupons', { code: 'BEMVINDO', kind: 'percent', value: 30, duration: 'once', methods: 'any', note: 'Boas-vindas' }), 'cupom');
must(await admin.post('/api/v1/admin/coupons', { code: 'PIX10', kind: 'fixed', value: '10,00', duration: 'repeating', durationCycles: 3, methods: 'pix' }), 'cupom');
must(await admin.post('/api/v1/admin/coupons', { code: 'BLACKFRIDAY', kind: 'percent', value: 50, duration: 'once', methods: 'any', validUntil: '2026-11-30T23:59:59-03:00', maxRedemptions: 100 }), 'cupom');
must(await admin.post('/api/v1/admin/billing/lastlink/sync', {}), 'sync');
const secret = 'whsec_demo';
saveLastlinkState(d, { webhookId: 'wh-demo', webhookSecretEnc: d.cipher.encrypt(secret) });
ll.webhooks.push({ id: 'wh-demo', url: `${ctx.base}/api/v1/webhooks/lastlink`, events: ['pix.paid', 'pix.refunded'], active: true, secret });
ll.now = () => Math.floor(ctx.clock.now() / 1000);

// afiliados
const carla = must(await admin.post('/api/v1/admin/affiliates', { name: 'Carla Mendes', code: 'carla', commissionPct: 25, commissionDuration: 'forever', email: 'carla@parceira.com', pixKey: 'carla@parceira.com' }), 'afiliado');
must(await admin.post('/api/v1/admin/affiliates', { name: 'Diego Tech Reviews', code: 'diegotech', commissionPct: 30, commissionDuration: 'first', email: 'diego@reviews.com' }), 'afiliado');
must(await admin.post('/api/v1/admin/affiliates', { name: 'Marina Consultoria', code: 'marina', commissionPct: 15, commissionDuration: 'months', commissionMonths: 6 }), 'afiliado');
for (let i = 0; i < 37; i++) await fetch(`${ctx.base}/r/carla`, { redirect: 'manual' });
for (let i = 0; i < 12; i++) await fetch(`${ctx.base}/r/diegotech`, { redirect: 'manual' });
for (let i = 0; i < 5; i++) await fetch(`${ctx.base}/r/marina`, { redirect: 'manual' });

async function store(name: string, email: string, ref?: string) {
  const c = ctx.client();
  const r = must(await c.post('/api/v1/auth/register', { storeName: name, ownerName: `Dona ${name}`, email, phone: '+5511988887777', password: 'Senha@Forte2026', acceptTerms: true, ...(ref ? { ref } : {}) }), name);
  c.token = r.accessToken;
  return c;
}
const platform = `${ctx.base}/api/v1/webhooks/lastlink/platform/${(await admin.get('/api/v1/admin/billing/lastlink')).body.platformWebhookUrl.split('/').pop()}`;
async function payCard(c: any, planId: string, months: number, id: string, extra: any = {}) {
  const ck = must(await c.post('/api/v1/billing/checkout', { planId, months, method: 'card' }), 'cartão');
  const src = new URL(ck.redirectUrl).searchParams.get('src');
  const cfg = d.repos.billing.planConfig(planId)!;
  return ll.platform(platform, { Id: id, IsTest: false, Event: 'Purchase_Order_Confirmed', CreatedAt: new Date().toISOString(), Data: { Buyer: { Email: 'compras@loja.com' }, Offer: { Id: cfg.lastlink.offerId }, Plan: { Recurrency: months }, Subscriptions: [{ Id: `sub_${id}` }], Utm: { Src: src }, Purchase: { PaymentId: `pay_${id}`, Recurrency: months, Price: { Value: cfg.lastlink.amounts?.[String(months)]! / 100 }, NextBilling: new Date(ctx.clock.now() + months * 30 * DAY).toISOString(), Parts: [{ PaymentMethod: 'credit_card', Card: { Brand: 'visa', LastDigits: String(4000 + months) } }], ...extra } } });
}

// Pix pago com cupom (indicada pela Carla)
const ana = await store('Loja da Ana Celulares', 'ana@loja.com', 'carla');
const ck1 = must(await ana.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'pix', couponCode: 'BEMVINDO', document: '529.982.247-25' }), 'pix');
await ll.pay(ll.charges.find((x) => x.externalReference === ck1.invoice.id)!.chargeId);
// cartão pago, anual (indicada pela Carla)
const norte = await store('Celulares Norte', 'norte@loja.com', 'carla');
await payCard(norte, 'escala', 12, 'norte1');
// cartão pago e depois cancelado (indicada pela Marina)
const sul = await store('iStore Sul', 'sul@loja.com', 'marina');
await payCard(sul, 'start', 1, 'sul1');
await ll.platform(platform, { Id: 'sul-cancel', IsTest: false, Event: 'Subscription_Canceled', CreatedAt: new Date().toISOString(), Data: { Utm: {}, Subscriptions: [{ Id: 'sub_sul1', CancellationReason: 'Fechou a loja física' }] } });
// Pix em aberto (indicada pelo Diego): dona vê o QR para pagar
const fone = await store('Fone Center', 'fone@loja.com', 'diegotech');
must(await fone.post('/api/v1/billing/checkout', { planId: 'cresc', months: 3, method: 'pix', couponCode: 'PIX10', document: '11.222.333/0001-81' }), 'pix aberto');
// em teste grátis
await store('Tech Cell Express', 'tech@loja.com');
// Pix pago e depois em atraso (venceu)
const mega = await store('Mega Cell', 'mega@loja.com', 'diegotech');
const ck2 = must(await mega.post('/api/v1/billing/checkout', { planId: 'start', months: 1, method: 'pix', document: '529.982.247-25' }), 'pix mega');
await ll.pay(ll.charges.find((x) => x.externalReference === ck2.invoice.id)!.chargeId);
const megaId = (await mega.get('/api/v1/me')).body.tenant.id;
const ms = d.repos.subscriptions.get(megaId)!; d.repos.subscriptions.upsert({ ...ms, status: 'past_due', periodEnd: ctx.clock.now() - 6 * DAY });
// repasse parcial para a Carla (1ª comissão já paga)
const firstCom = d.repos.billing.commissions({ affiliateId: carla.id }).at(-1);
if (firstCom) d.repos.billing.saveCommission({ ...firstCom, status: 'paid', paidAt: ctx.clock.now(), note: 'Repasse 20/11' });

console.log(`BASE=${ctx.base}`);
console.log('admin: admin@recuperafone.com / Admin@2026 · loja com Pix em aberto: fone@loja.com / Senha@Forte2026');
await new Promise(() => {}); // fica no ar para os prints
