import type { Deps, Actor } from '../shared';
import { audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { LIFETIME_END, PERIODS, PERIOD_LABEL, addMonths, clampPct, defaultPlanBilling, normalizeCode, type Affiliate, type BillingSettings, type Coupon, type PlanBilling } from '../../domain/billing';
import { formatBRL } from '../../domain/money';
import { ddmmyyyy } from '../../domain/time';
import { appUrl, billingSettings, lastlinkApi, planWithConfig, saveBillingSettings, saveLastlinkState, saveSubBilling, subBillingOf } from './config';
import { createCycleInvoice, createManualInvoice, issuePix, markPaid, openInvoices, quoteFor, voidInvoice } from './engine';
import { syncCoupon } from './sync';
import { billingStatus } from './checkout';

const DAY = 86_400_000;
const num = (v: unknown, def: number | null = null) => { if (v === null || v === undefined || v === '') return def; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : def; };
const centsOf = (v: unknown): number | null => { if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return Math.round(v); const n = Number(String(v).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : null; };
const dateOf = (v: unknown) => { if (!v) return null; const n = Date.parse(String(v)); return Number.isFinite(n) ? n : null; };

// ---------------------------------------------------------------- planos
function planDto(d: Deps, planId: string) {
  const pc = planWithConfig(d, planId)!;
  const { plan: p, cfg: c } = pc;
  return { id: p.id, name: p.name, description: p.description, priceCents: p.priceCents, price: p.priceCents != null ? formatBRL(p.priceCents) : 'Sob consulta', leadCap: p.leadCap, extraCents: p.extraCents, position: p.position,
    active: c.active, public: c.public, features: c.features, periods: c.periods, pixDiscountPct: c.pixDiscountPct, trialDays: c.trialDays, subscribers: d.repos.plans.countTenants(p.id),
    lastlink: { offerId: c.lastlink.offerId ?? null, checkoutUrl: c.lastlink.checkoutUrl ?? null, pixReady: !!c.lastlink.pixPlans },
    prices: p.priceCents != null ? c.periods.map((x) => ({ months: x.months, label: PERIOD_LABEL[x.months], card: formatBRL(quoteFor(d, p.id, x.months, 'card', null).totalCents), pix: formatBRL(quoteFor(d, p.id, x.months, 'pix', null).totalCents) })) : [] };
}
export function adminPlans(d: Deps) { return { items: d.repos.plans.list().map((p) => planDto(d, p.id)), settings: billingSettings(d) }; }

export function savePlan(d: Deps, actor: Actor, id: string | null, i: any) {
  const isNew = !id;
  const pid = isNew ? String(i.id ?? i.name ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) : id!;
  if (!pid) throw invalid('Informe o nome do plano');
  const cur = d.repos.plans.get(pid);
  if (isNew && cur) throw new DomainError('CONFLICT', 'Já existe um plano com esse código');
  if (!isNew && !cur) throw new DomainError('NOT_FOUND', 'Plano não encontrado');
  const name = String(i.name ?? cur?.name ?? '').trim().slice(0, 40);
  if (!name) throw invalid('Informe o nome do plano');
  const price = i.priceCents !== undefined ? (i.priceCents === null ? null : centsOf(i.priceCents)) : cur?.priceCents ?? null;
  if (price != null && (price < 500 || price > 10_000_000)) throw invalid('Preço mensal entre R$ 5 e R$ 100.000');
  const leadCap = i.leadCap !== undefined ? (i.leadCap === null || i.leadCap === '' ? null : num(i.leadCap)) : cur?.leadCap ?? null;
  if (leadCap != null && (!Number.isInteger(leadCap) || leadCap <= 0)) throw invalid('Limite de leads inválido');
  const extra = i.extraCents !== undefined ? centsOf(i.extraCents) ?? 0 : cur?.extraCents ?? 0;
  const position = num(i.position, cur?.position ?? d.repos.plans.list().length + 1)!;
  const prev = d.repos.billing.planConfig(pid) ?? defaultPlanBilling(pid);
  const periods = Array.isArray(i.periods) ? i.periods.filter((x: any) => (PERIODS as readonly number[]).includes(Number(x?.months))).map((x: any) => ({ months: Number(x.months) as 1, discountPct: clampPct(num(x.discountPct, 0)!) })) : prev.periods;
  if (!periods.length) throw invalid('Escolha pelo menos um período (mensal, trimestral, semestral ou anual)');
  const uniq = [...new Map(periods.map((x: any) => [x.months, x])).values()].sort((a: any, b: any) => a.months - b.months) as PlanBilling['periods'];
  const cfg: PlanBilling = { ...prev, planId: pid, active: i.active !== undefined ? !!i.active : prev.active, public: i.public !== undefined ? !!i.public : prev.public,
    features: Array.isArray(i.features) ? i.features.map((f: any) => String(f).trim().slice(0, 80)).filter(Boolean).slice(0, 12) : prev.features,
    periods: uniq, pixDiscountPct: i.pixDiscountPct !== undefined ? (i.pixDiscountPct === null || i.pixDiscountPct === '' ? null : clampPct(num(i.pixDiscountPct, 0)!)) : prev.pixDiscountPct,
    trialDays: i.trialDays !== undefined ? (i.trialDays === null || i.trialDays === '' ? null : Math.max(0, Math.min(90, Math.round(num(i.trialDays, 0)!)))) : prev.trialDays };
  d.uow.transaction(() => {
    d.repos.plans.upsert({ id: pid, name, description: String(i.description ?? cur?.description ?? '').slice(0, 200), priceCents: price, leadCap, extraCents: extra, position });
    d.repos.billing.savePlanConfig(cfg);
  });
  audit(d, actor, isNew ? 'admin.plan.create' : 'admin.plan.update', pid, { price, periods: uniq.map((x) => x.months) }, null);
  return planDto(d, pid);
}

// ---------------------------------------------------------------- assinaturas
function subRow(d: Deps, tenantId: string) {
  const t = d.repos.tenants.get(tenantId);
  const sub = d.repos.subscriptions.get(tenantId);
  if (!t || !sub) return null;
  const sb = subBillingOf(d, tenantId);
  const plan = d.repos.plans.get(sub.planId);
  const cfg = planWithConfig(d, sub.planId)?.cfg;
  const aff = sb.affiliateId ? d.repos.billing.affiliate(sb.affiliateId) : null;
  const disc = cfg?.periods.find((x) => x.months === sb.periodMonths)?.discountPct ?? 0;
  const mrr = sb.lifetimeAt ? 0 : sub.status === 'active' && sb.customPriceCents ? sb.customPriceCents : sub.status === 'active' && plan?.priceCents ? Math.round(plan.priceCents * (1 - disc / 100) * (sb.method === 'pix' ? 1 - (cfg?.pixDiscountPct ?? billingSettings(d).pixDiscountPct) / 100 : 1)) : 0;
  const st = billingStatus(d, tenantId);
  return { tenantId, store: t.name, tenantStatus: t.status, planId: sub.planId, plan: plan?.name ?? sub.planId, status: sub.status, statusLabel: st?.statusLabel, method: sb.method, methodLabel: sb.method === 'manual' && !sb.lifetimeAt && !sb.customPriceCents ? 'Manual / cortesia' : st?.methodLabel, period: PERIOD_LABEL[sb.periodMonths] ?? `${sb.periodMonths}m`, periodMonths: sb.periodMonths,
    lifetime: !!sb.lifetimeAt, lifetimeSince: st?.lifetimeSince ?? null, lifetimeNote: sb.lifetimeNote ?? null, customPriceCents: sb.customPriceCents ?? null, customPrice: st?.customPrice ?? null, planPrice: plan?.priceCents != null ? formatBRL(plan.priceCents) : null, planPriceCents: plan?.priceCents ?? null,
    nextDue: st?.nextDue, periodEnd: sub.periodEnd, mrrCents: mrr, mrr: formatBRL(mrr), cancelAtPeriodEnd: sb.cancelAtPeriodEnd, suspendedByBilling: sb.suspendedByBilling,
    coupon: sb.couponId ? d.repos.billing.coupon(sb.couponId)?.code ?? null : null, affiliate: aff ? { id: aff.id, name: aff.name, code: aff.code } : null, openInvoice: st?.openInvoice ?? null, providerRef: sb.providerRef };
}
export function adminSubscriptions(d: Deps, f: { status?: string; q?: string } = {}) {
  const q = (f.q ?? '').trim().toLowerCase();
  const items = d.repos.subscriptions.all().map((s) => subRow(d, s.tenantId)).filter((x): x is NonNullable<typeof x> => !!x)
    .filter((x) => (!f.status || f.status === 'todas' || (f.status === 'vitalicias' ? x.lifetime : f.status === 'combinadas' ? !!x.customPriceCents : x.status === f.status) || (f.status === 'suspensas' && x.tenantStatus === 'suspended')) && (!q || x.store.toLowerCase().includes(q) || (x.coupon ?? '').toLowerCase().includes(q)))
    .sort((a, b) => a.store.localeCompare(b.store));
  return { items };
}

/** POST /admin/subscriptions/:tenantId — ações do admin numa assinatura. */
export async function adminSubscriptionAction(d: Deps, actor: Actor, tenantId: string, i: any) {
  const sub = d.repos.subscriptions.get(tenantId);
  if (!sub) throw new DomainError('NOT_FOUND', 'Assinatura não encontrada');
  const sb = subBillingOf(d, tenantId);
  const now = d.clock.now();
  const act = String(i.action ?? '');
  let warning: string | null = null;
  const cardWarn = (what: string) => (sb.method === 'card' && sb.providerRef ? `${what} Cancele a recorrência do cartão no painel da Lastlink para ela não cobrar de novo.` : null);
  // loja vitalícia: só troca de plano e revogação (o resto é cobrança, que ela não tem)
  if (sb.lifetimeAt && !['change_plan', 'revoke_lifetime', 'grant_lifetime', 'void_invoice'].includes(act)) throw invalid('Esta loja tem acesso vitalício gratuito: revogue o acesso antes de mexer na cobrança');
  if (act === 'grant_lifetime') {
    for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
    d.repos.subscriptions.upsert({ ...sub, status: 'active', periodEnd: LIFETIME_END, paymentMethod: 'Cortesia', cardLast4: null });
    saveSubBilling(d, { ...subBillingOf(d, tenantId), method: 'manual', lifetimeAt: sb.lifetimeAt ?? now, lifetimeNote: String(i.note ?? sb.lifetimeNote ?? '').trim().slice(0, 200) || null, customPriceCents: null, trialEndsAt: null, cancelAtPeriodEnd: false, canceledAt: null, suspendedByBilling: false });
    const t = d.repos.tenants.get(tenantId); if (t?.status === 'suspended' && sb.suspendedByBilling) d.repos.tenants.update({ ...t, status: 'active' });
    warning = cardWarn('Acesso vitalício liberado.');
  } else if (act === 'revoke_lifetime') {
    if (!sb.lifetimeAt) throw invalid('Esta loja não tem acesso vitalício');
    // a loja ganha alguns dias para escolher um plano; depois disso, o motor de cobrança segue o fluxo normal
    const days = Math.max(1, Math.min(90, Math.round(num(i.days, 7)!)));
    d.repos.subscriptions.upsert({ ...sub, status: 'trialing', periodEnd: now + days * DAY });
    saveSubBilling(d, { ...sb, lifetimeAt: null, lifetimeNote: null, trialEndsAt: now + days * DAY });
  } else if (act === 'set_price') {
    const cents = i.priceCents === null || i.priceCents === '' || i.price === null || i.price === '' ? null : typeof i.priceCents === 'number' ? Math.round(i.priceCents) : centsOf(i.price ?? i.priceCents);
    if (cents != null && (cents < 100 || cents > 10_000_000)) throw invalid('Preço mensal entre R$ 1 e R$ 100.000');
    if (cents != null && sb.method !== 'manual') { for (const o of openInvoices(d, tenantId)) if (d.repos.billing.inv(o.i.id)?.method === 'pix') await voidInvoice(d, o.i.id); warning = cardWarn('Cobrança passou para valor combinado.'); }
    saveSubBilling(d, { ...subBillingOf(d, tenantId), customPriceCents: cents, ...(cents != null ? { method: 'manual' as const } : {}) });
  } else if (act === 'issue_invoice') {
    const months = (PERIODS as readonly number[]).includes(Number(i.months)) ? Number(i.months) : sb.periodMonths || 1;
    const plan = d.repos.plans.get(sub.planId);
    const amount = i.amount !== undefined && i.amount !== null && i.amount !== '' ? centsOf(i.amount) : (sb.customPriceCents ?? plan?.priceCents ?? 0) * months;
    if (!amount || amount < 100 || amount > 100_000_000) throw invalid('Informe o valor da fatura (mínimo R$ 1)');
    for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
    createManualInvoice(d, tenantId, { planId: sub.planId, months, amountCents: amount, dueAt: Math.max(sub.periodEnd, now), label: i.description ? String(i.description).slice(0, 80) : null });
  } else if (act === 'void_invoice') {
    const open = openInvoices(d, tenantId);
    if (!open.length) throw invalid('Nenhuma fatura em aberto');
    for (const o of open) await voidInvoice(d, o.i.id);
  } else if (act === 'change_plan') {
    if (!d.repos.plans.get(String(i.planId))) throw invalid('Plano inválido');
    d.repos.subscriptions.upsert({ ...sub, planId: String(i.planId) });
    if (i.periodMonths && (PERIODS as readonly number[]).includes(Number(i.periodMonths))) saveSubBilling(d, { ...sb, periodMonths: Number(i.periodMonths) });
  } else if (act === 'extend') {
    const days = Math.round(num(i.days, 0)!);
    if (days <= 0 || days > 730) throw invalid('Dias entre 1 e 730');
    const base = Math.max(sub.periodEnd, now);
    d.repos.subscriptions.upsert({ ...sub, status: 'active', periodEnd: base + days * DAY });
    if (sb.trialEndsAt) saveSubBilling(d, { ...sb, trialEndsAt: null });
  } else if (act === 'set_method') {
    const m = String(i.method);
    if (!['card', 'pix', 'manual'].includes(m)) throw invalid('Forma inválida');
    if (m !== 'manual' && sb.customPriceCents) throw invalid('Esta loja tem preço combinado (cobrança manual): remova o preço personalizado antes');
    saveSubBilling(d, { ...sb, method: m as any });
  } else if (act === 'trial') {
    const days = Math.max(1, Math.min(90, Math.round(num(i.days, billingSettings(d).trialDays)!)));
    d.repos.subscriptions.upsert({ ...sub, status: 'trialing', periodEnd: now + days * DAY });
    saveSubBilling(d, { ...sb, trialEndsAt: now + days * DAY, method: sb.method });
  } else if (act === 'cancel') {
    for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
    if (i.immediately) { d.repos.subscriptions.upsert({ ...sub, status: 'canceled', periodEnd: Math.min(sub.periodEnd, now) }); saveSubBilling(d, { ...sb, canceledAt: now, cancelAtPeriodEnd: false }); }
    else saveSubBilling(d, { ...sb, cancelAtPeriodEnd: true });
  } else if (act === 'reactivate') {
    d.repos.subscriptions.upsert({ ...sub, status: 'active', periodEnd: sub.periodEnd > now ? sub.periodEnd : addMonths(now, sb.periodMonths || 1) });
    saveSubBilling(d, { ...sb, cancelAtPeriodEnd: false, canceledAt: null });
    const t = d.repos.tenants.get(tenantId); if (t?.status === 'suspended' && sb.suspendedByBilling) { d.repos.tenants.update({ ...t, status: 'active' }); saveSubBilling(d, { ...subBillingOf(d, tenantId), suspendedByBilling: false }); }
  } else if (act === 'issue_pix') {
    if (sb.customPriceCents) throw invalid('Preço combinado: use "Gerar fatura" (a Lastlink só cobra os valores dos planos)');
    if (!sb.buyerDocument) throw invalid('A loja ainda não informou CPF/CNPJ para o Pix');
    for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
    const coupon = sb.couponId ? d.repos.billing.coupon(sb.couponId) : null;
    const { inv } = createCycleInvoice(d, tenantId, { planId: sub.planId, months: sb.periodMonths || 1, coupon, dueAt: Math.max(sub.periodEnd, now) });
    saveSubBilling(d, { ...subBillingOf(d, tenantId), method: 'pix' });
    await issuePix(d, inv.id);
  } else if (act === 'mark_paid') {
    const open = openInvoices(d, tenantId)[0];
    if (!open) throw invalid('Nenhuma fatura em aberto');
    markPaid(d, open.i.id, 'admin');
  } else throw invalid('Ação desconhecida');
  audit(d, actor, `admin.subscription.${act}`, tenantId, { ...i, action: undefined }, tenantId);
  d.events.publish({ type: 'BillingUpdated', tenantId, reason: `admin_${act}`, at: now });
  return { ...subRow(d, tenantId)!, warning };
}

// ---------------------------------------------------------------- cupons
function couponDto(c: Coupon, d: Deps) {
  const tz = d.config.tzOffsetMin;
  return { ...c, valueLabel: c.kind === 'percent' ? `${c.value}%` : formatBRL(c.value), durationLabel: c.duration === 'once' ? 'Só no 1º pagamento' : c.duration === 'forever' ? 'Para sempre' : `${c.durationCycles} ciclos`,
    methodsLabel: c.methods === 'any' ? 'Cartão e Pix' : c.methods === 'pix' ? 'Só Pix' : 'Só cartão', validUntilLabel: c.validUntil ? ddmmyyyy(c.validUntil, tz) : null, validFromLabel: c.validFrom ? ddmmyyyy(c.validFrom, tz) : null,
    plans: c.planIds.map((p) => d.repos.plans.get(p)?.name ?? p), syncedOffers: Object.keys(c.lastlink).length };
}
export function adminCoupons(d: Deps) { return { items: d.repos.billing.coupons().map((c) => couponDto(c, d)) }; }

export async function saveCoupon(d: Deps, actor: Actor, id: string | null, i: any) {
  const cur = id ? d.repos.billing.coupon(id) : null;
  if (id && !cur) throw new DomainError('NOT_FOUND', 'Cupom não encontrado');
  const code = normalizeCode(i.code ?? cur?.code ?? '');
  if (code.length < 3) throw invalid('Código com pelo menos 3 letras/números');
  const other = d.repos.billing.couponByCode(code);
  if (other && other.id !== id) throw new DomainError('CONFLICT', 'Já existe um cupom com esse código');
  const kind = (i.kind ?? cur?.kind ?? 'percent') === 'fixed' ? 'fixed' : 'percent';
  const value = kind === 'percent' ? clampPct(num(i.value, cur?.value ?? 0)!) : (centsOf(i.value) ?? cur?.value ?? 0);
  if (value <= 0) throw invalid(kind === 'percent' ? 'Desconto entre 1% e 100%' : 'Informe o valor do desconto');
  const duration = ['once', 'repeating', 'forever'].includes(i.duration) ? i.duration : cur?.duration ?? 'once';
  const c: Coupon = { id: cur?.id ?? d.ids.next('cup'), code, kind, value, duration, durationCycles: duration === 'repeating' ? Math.max(1, Math.round(num(i.durationCycles, cur?.durationCycles ?? 3)!)) : null,
    methods: ['card', 'pix'].includes(i.methods) ? i.methods : i.methods === 'any' ? 'any' : cur?.methods ?? 'any', planIds: Array.isArray(i.planIds) ? i.planIds.filter((p: string) => d.repos.plans.get(p)) : cur?.planIds ?? [],
    validFrom: i.validFrom !== undefined ? dateOf(i.validFrom) : cur?.validFrom ?? null, validUntil: i.validUntil !== undefined ? dateOf(i.validUntil) : cur?.validUntil ?? null,
    maxRedemptions: i.maxRedemptions !== undefined ? (i.maxRedemptions === null || i.maxRedemptions === '' ? null : Math.max(1, Math.round(num(i.maxRedemptions, 1)!))) : cur?.maxRedemptions ?? null,
    redemptions: cur?.redemptions ?? 0, active: i.active !== undefined ? !!i.active : cur?.active ?? true, note: String(i.note ?? cur?.note ?? '').slice(0, 200), lastlink: cur?.lastlink ?? {}, createdAt: cur?.createdAt ?? d.clock.now() };
  if (cur && cur.code !== c.code && Object.keys(cur.lastlink).length) throw invalid('O código não muda depois de enviado à Lastlink: desative este e crie outro');
  d.repos.billing.saveCoupon(c);
  audit(d, actor, id ? 'admin.coupon.update' : 'admin.coupon.create', c.id, { code: c.code }, null);
  // espelha na Lastlink se ela estiver configurada e o catálogo sincronizado
  const api = lastlinkApi(d);
  let sync: string[] = [];
  if (api && (Object.keys(c.lastlink).length || d.repos.billing.planConfigs().some((p) => p.lastlink.offerId))) { try { sync = await syncCoupon(d, api, c); } catch (e) { sync = [String((e as any)?.message ?? e)]; } }
  return { ...couponDto(d.repos.billing.coupon(c.id)!, d), sync };
}

// ---------------------------------------------------------------- afiliados
const refLink = (d: Deps, code: string) => `${appUrl(d)}/r/${code}`;
function affiliateDto(d: Deps, a: Affiliate) {
  const referred = d.repos.billing.subs().filter((s) => s.affiliateId === a.id);
  const active = referred.filter((s) => d.repos.subscriptions.get(s.tenantId)?.status === 'active');
  const com = d.repos.billing.commissions({ affiliateId: a.id });
  const sum = (st: string) => com.filter((c) => c.status === st).reduce((n, c) => n + c.amountCents, 0);
  return { ...a, link: refLink(d, a.code), referrals: referred.length, activeReferrals: active.length, pending: formatBRL(sum('pending')), pendingCents: sum('pending'), paid: formatBRL(sum('paid')),
    durationLabel: a.commissionDuration === 'first' ? 'Só no 1º pagamento' : a.commissionDuration === 'months' ? `Por ${a.commissionMonths} pagamentos` : 'Enquanto a loja pagar' };
}
export function adminAffiliates(d: Deps) { return { items: d.repos.billing.affiliates().map((a) => affiliateDto(d, a)), defaultPct: billingSettings(d).affiliateDefaultPct }; }

export function saveAffiliate(d: Deps, actor: Actor, id: string | null, i: any) {
  const cur = id ? d.repos.billing.affiliate(id) : null;
  if (id && !cur) throw new DomainError('NOT_FOUND', 'Afiliado não encontrado');
  const name = String(i.name ?? cur?.name ?? '').trim().slice(0, 80);
  if (!name) throw invalid('Informe o nome do afiliado');
  const code = normalizeCode(i.code ?? cur?.code ?? name.split(/\s+/)[0] + Math.floor(100 + Math.random() * 900)).toLowerCase();
  if (code.length < 3) throw invalid('Código do link com pelo menos 3 letras/números');
  const other = d.repos.billing.affiliateByCode(code);
  if (other && other.id !== id) throw new DomainError('CONFLICT', 'Esse código de link já é de outro afiliado');
  const dur = ['first', 'months', 'forever'].includes(i.commissionDuration) ? i.commissionDuration : cur?.commissionDuration ?? 'forever';
  const a: Affiliate = { id: cur?.id ?? d.ids.next('aff'), code, name, email: i.email !== undefined ? (String(i.email).trim().toLowerCase().slice(0, 120) || null) : cur?.email ?? null, phone: i.phone !== undefined ? (String(i.phone).replace(/[^\d+]/g, '').slice(0, 20) || null) : cur?.phone ?? null,
    document: i.document !== undefined ? (String(i.document).replace(/\D/g, '').slice(0, 14) || null) : cur?.document ?? null, pixKey: i.pixKey !== undefined ? (String(i.pixKey).trim().slice(0, 120) || null) : cur?.pixKey ?? null,
    commissionPct: clampPct(num(i.commissionPct, cur?.commissionPct ?? billingSettings(d).affiliateDefaultPct)!), commissionDuration: dur, commissionMonths: dur === 'months' ? Math.max(1, Math.round(num(i.commissionMonths, cur?.commissionMonths ?? 12)!)) : null,
    active: i.active !== undefined ? !!i.active : cur?.active ?? true, clicks: cur?.clicks ?? 0, note: String(i.note ?? cur?.note ?? '').slice(0, 300), createdAt: cur?.createdAt ?? d.clock.now() };
  d.repos.billing.saveAffiliate(a);
  audit(d, actor, id ? 'admin.affiliate.update' : 'admin.affiliate.create', a.id, { code }, null);
  return affiliateDto(d, a);
}
export function adminAffiliate(d: Deps, id: string) {
  const a = d.repos.billing.affiliate(id);
  if (!a) throw new DomainError('NOT_FOUND', 'Afiliado não encontrado');
  const tz = d.config.tzOffsetMin;
  return { ...affiliateDto(d, a),
    stores: d.repos.billing.subs().filter((s) => s.affiliateId === a.id).map((s) => ({ tenantId: s.tenantId, store: d.repos.tenants.get(s.tenantId)?.name ?? '—', status: d.repos.subscriptions.get(s.tenantId)?.status ?? '—', since: s.referredAt ? ddmmyyyy(s.referredAt, tz) : '—' })),
    commissions: d.repos.billing.commissions({ affiliateId: a.id }).map((c) => ({ ...c, amount: formatBRL(c.amountCents), base: formatBRL(c.baseCents), store: d.repos.tenants.get(c.tenantId)?.name ?? '—', when: ddmmyyyy(c.createdAt, tz), paidWhen: c.paidAt ? ddmmyyyy(c.paidAt, tz) : null })) };
}
/** POST /admin/affiliates/:id/payout — marca as comissões pendentes como pagas (repasse feito pelo admin). */
export function payAffiliate(d: Deps, actor: Actor, id: string, note?: string) {
  const a = d.repos.billing.affiliate(id);
  if (!a) throw new DomainError('NOT_FOUND', 'Afiliado não encontrado');
  const pend = d.repos.billing.commissions({ affiliateId: id, status: 'pending' });
  const now = d.clock.now();
  d.uow.transaction(() => { for (const c of pend) d.repos.billing.saveCommission({ ...c, status: 'paid', paidAt: now, note: note?.slice(0, 200) ?? c.note }); });
  const total = pend.reduce((n, c) => n + c.amountCents, 0);
  audit(d, actor, 'admin.affiliate.payout', id, { count: pend.length, totalCents: total }, null);
  return { paid: pend.length, total: formatBRL(total) };
}

// ---------------------------------------------------------------- ajustes, credenciais e métricas
export function adminBillingSettings(d: Deps) { return billingSettings(d); }
export function updateBillingSettings(d: Deps, actor: Actor, i: Partial<BillingSettings>) {
  const p: Partial<BillingSettings> = {};
  const int = (v: unknown, min: number, max: number) => Math.max(min, Math.min(max, Math.round(num(v, min)!)));
  if (i.trialDays !== undefined) p.trialDays = int(i.trialDays, 0, 90);
  if (i.graceDays !== undefined) p.graceDays = int(i.graceDays, 0, 30);
  if (i.suspendAfterDays !== undefined) p.suspendAfterDays = int(i.suspendAfterDays, 1, 120);
  if (i.renewalLeadDays !== undefined) p.renewalLeadDays = int(i.renewalLeadDays, 0, 15);
  if (i.pixDiscountPct !== undefined) p.pixDiscountPct = clampPct(num(i.pixDiscountPct, 0)!);
  if (i.affiliateDefaultPct !== undefined) p.affiliateDefaultPct = clampPct(num(i.affiliateDefaultPct, 0)!);
  if (i.affiliateCookieDays !== undefined) p.affiliateCookieDays = int(i.affiliateCookieDays, 1, 365);
  for (const k of ['autoSuspend', 'cardEnabled', 'pixEnabled'] as const) if (i[k] !== undefined) p[k] = !!i[k];
  if (i.productTitle !== undefined) p.productTitle = String(i.productTitle).trim().slice(0, 60) || 'Recuperafone';
  const s = saveBillingSettings(d, p);
  audit(d, actor, 'admin.billing.settings', null, p, null);
  return s;
}
/** PUT /admin/billing/lastlink/credentials — guarda client_id/client_secret cifrados (a variável de ambiente tem prioridade). */
export function saveLastlinkCredentials(d: Deps, actor: Actor, clientId: string, clientSecret: string) {
  const id = String(clientId ?? '').trim(); const secret = String(clientSecret ?? '').trim();
  if (!/^[\w-]{10,200}$/.test(id) || secret.length < 16 || secret.length > 300) throw invalid('client_id ou client_secret inválido');
  saveLastlinkState(d, { clientIdEnc: d.cipher.encrypt(id), clientSecretEnc: d.cipher.encrypt(secret), clientIdHint: `${id.slice(0, 12)}…${id.slice(-4)}`, lastTestOk: null, lastError: null });
  audit(d, actor, 'admin.lastlink.credentials', null, { clientId: `${id.slice(0, 12)}…` }, null);
  return { ok: true };
}

export function billingMetrics(d: Deps) {
  const subs = adminSubscriptions(d).items;
  const now = d.clock.now();
  const count = (s: string) => subs.filter((x) => x.status === s).length;
  const mrr = subs.reduce((n, x) => n + x.mrrCents, 0);
  const monthStart = (() => { const l = new Date(now - 3 * 3600_000); return Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), 1) + 3 * 3600_000; })();
  const paidThisMonth = d.repos.invoices.listAll().filter((i) => i.status === 'paid' && (i.paidAt ?? 0) >= monthStart && d.repos.billing.inv(i.id) && !d.repos.billing.inv(i.id)!.refundedAt);
  const canceled30 = d.repos.billing.subs().filter((s) => s.canceledAt && s.canceledAt > now - 30 * DAY).length;
  const base = count('active') + canceled30;
  const byMethod = (m: string) => subs.filter((x) => x.status === 'active' && x.method === m).length;
  const pendingCommissions = d.repos.billing.commissions({ status: 'pending' }).reduce((n, c) => n + c.amountCents, 0);
  return {
    mrr: formatBRL(mrr), mrrCents: mrr, arr: formatBRL(mrr * 12), active: subs.filter((x) => x.status === 'active' && !x.lifetime).length, lifetime: subs.filter((x) => x.lifetime).length, custom: subs.filter((x) => x.customPriceCents && !x.lifetime).length, trialing: count('trialing'), pastDue: count('past_due'), canceled: count('canceled'),
    suspended: subs.filter((x) => x.suspendedByBilling && x.tenantStatus === 'suspended').length,
    churn30: base ? Math.round((canceled30 / base) * 1000) / 10 : 0, revenueMonth: formatBRL(paidThisMonth.reduce((n, i) => n + i.amountCents, 0)), paymentsMonth: paidThisMonth.length,
    byMethod: { card: byMethod('card'), pix: byMethod('pix'), manual: byMethod('manual') }, pendingCommissions: formatBRL(pendingCommissions),
    byPlan: d.repos.plans.list().map((p) => ({ id: p.id, name: p.name, active: subs.filter((x) => x.planId === p.id && x.status === 'active').length })),
    events: d.repos.billing.events(15).map((e) => ({ ...e, when: ddmmyyyy(e.at, d.config.tzOffsetMin) })),
  };
}
