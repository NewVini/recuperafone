import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { PERIODS, PERIOD_LABEL, couponProblem, normalizeCode, validDocument, type BillingMethod } from '../../domain/billing';
import { formatBRL } from '../../domain/money';
import { ddmmyyyy } from '../../domain/time';
import { billingSettings, planWithConfig, saveSubBilling, subBillingOf } from './config';
import { createCycleInvoice, issuePix, openInvoices, paidCycles, quoteFor, voidInvoice } from './engine';

/** Planos à venda, com os preços de cada período no cartão e no Pix (tela Assinatura e cadastro). */
export function billingOptions(d: Deps) {
  const s = billingSettings(d);
  const plans = d.repos.plans.list().map((p) => ({ p, c: planWithConfig(d, p.id)!.cfg })).filter(({ p, c }) => c.active && c.public && p.priceCents != null);
  return {
    methods: { card: s.cardEnabled, pix: s.pixEnabled }, pixDiscountPct: s.pixDiscountPct,
    plans: plans.map(({ p, c }) => ({
      id: p.id, name: p.name, description: p.description, leadCap: p.leadCap, features: c.features, trialDays: c.trialDays ?? s.trialDays,
      periods: c.periods.filter((x) => (PERIODS as readonly number[]).includes(x.months)).sort((a, b) => a.months - b.months).map((x) => {
        const card = quoteFor(d, p.id, x.months, 'card', null); const pix = quoteFor(d, p.id, x.months, 'pix', null);
        return { months: x.months, label: PERIOD_LABEL[x.months], discountPct: x.discountPct, card: { total: formatBRL(card.totalCents), totalCents: card.totalCents, monthly: formatBRL(card.monthlyCents) }, pix: { total: formatBRL(pix.totalCents), totalCents: pix.totalCents, monthly: formatBRL(pix.monthlyCents), pct: pix.pixPct } };
      }),
      cardReady: !!c.lastlink.checkoutUrl, pixReady: !!c.lastlink.pixPlans && Object.keys(c.lastlink.pixPlans).length > 0,
    })),
  };
}

/** GET /public/plans — preços da página de vendas (os mesmos que o admin configura), sem login. */
export function publicPlans(d: Deps) {
  const o = billingOptions(d); const s = billingSettings(d);
  const custom = d.repos.plans.list().find((p) => p.priceCents == null);
  return {
    trialDays: s.trialDays, pixDiscountPct: s.pixDiscountPct, methods: o.methods,
    plans: o.plans.map((p) => ({ id: p.id, name: p.name, description: p.description, leadCap: p.leadCap, features: p.features, periods: p.periods })),
    custom: custom ? { name: custom.name, description: custom.description } : null,
  };
}

function findCoupon(d: Deps, code: string | undefined | null) {
  const c = normalizeCode(code ?? '');
  return c ? d.repos.billing.couponByCode(c) : null;
}

/** POST /billing/quote — prévia com período, forma de pagamento e cupom. */
export function quoteCheckout(d: Deps, actor: Actor, i: { planId: string; months: number; method: BillingMethod; couponCode?: string }) {
  tenantOf(actor);
  const coupon = i.couponCode ? findCoupon(d, i.couponCode) : null;
  const problem = i.couponCode ? couponProblem(coupon, { planId: i.planId, method: i.method, now: d.clock.now() }) : null;
  const q = quoteFor(d, i.planId, i.months, i.method, problem ? null : coupon, 0);
  return { ...q, total: formatBRL(q.totalCents), base: formatBRL(q.baseCents), coupon: i.couponCode ? { code: normalizeCode(i.couponCode), ok: !problem, message: problem ?? 'Cupom aplicado', discount: formatBRL(q.couponDiscountCents) } : null };
}

/**
 * POST /billing/checkout — contrata/renova. Cartão: devolve o link do checkout da Lastlink (a renovação mensal no cartão
 * é dela); Pix: gera a fatura e o Pix na hora, com o desconto do Pix (e o cupom).
 */
export async function startCheckout(d: Deps, actor: Actor, i: { planId: string; months: number; method: BillingMethod; couponCode?: string; document?: string; name?: string }) {
  const tenantId = tenantOf(actor);
  const special = subBillingOf(d, tenantId);
  if (special.lifetimeAt) throw new DomainError('CONFLICT', 'Sua loja tem acesso vitalício gratuito: não há nada a pagar.');
  if (special.customPriceCents) throw new DomainError('CONFLICT', 'Sua loja tem um valor combinado com o Recuperafone: as faturas aparecem nesta tela e o pagamento é feito direto com a gente.');
  const s = billingSettings(d);
  const pc = planWithConfig(d, i.planId);
  if (!pc || !pc.cfg.active || pc.plan.priceCents == null) throw new DomainError('VALIDATION', 'Plano indisponível');
  if (!pc.cfg.periods.some((p) => p.months === i.months)) throw invalid('Período indisponível para este plano');
  if (i.method === 'card' && !s.cardEnabled) throw invalid('Pagamento no cartão desativado');
  if (i.method === 'pix' && !s.pixEnabled) throw invalid('Pagamento no Pix desativado');
  const coupon = i.couponCode ? findCoupon(d, i.couponCode) : null;
  if (i.couponCode) { const p = couponProblem(coupon, { planId: i.planId, method: i.method, now: d.clock.now() }); if (p) throw invalid(p); }
  const owner = d.repos.users.get(actor.userId);
  const sb = subBillingOf(d, tenantId);
  const doc = i.document ? validDocument(i.document) : sb.buyerDocument;
  if (i.document && !doc) throw invalid('CPF ou CNPJ inválido', { field: 'document' });
  saveSubBilling(d, { ...sb, buyerDocument: doc, buyerName: i.name?.trim().slice(0, 80) || sb.buyerName || owner?.name || null, buyerEmail: sb.buyerEmail ?? owner?.email ?? null });

  if (i.method === 'card') {
    const url = pc.cfg.lastlink.checkoutUrl;
    if (!url) throw new DomainError('CONFLICT', 'Pagamento no cartão ainda não disponível para este plano (o admin precisa sincronizar com a Lastlink)');
    const ses = { id: d.ids.next('cs'), tenantId, planId: i.planId, periodMonths: i.months, method: 'card' as const, couponId: coupon?.id ?? null, createdAt: d.clock.now(), completedAt: null };
    d.repos.billing.saveSession(ses);
    const aff = sb.affiliateId ? d.repos.billing.affiliate(sb.affiliateId) : null;
    // src identifica a loja no webhook da Lastlink (ela repassa os parâmetros da URL do checkout)
    const q = new URLSearchParams({ src: ses.id, utm_source: 'recuperafone', utm_medium: 'painel', utm_campaign: i.planId, utm_content: `${i.months}m`, ...(aff ? { sck: aff.code } : {}) });
    audit(d, actor, 'billing.checkout.card', tenantId, { planId: i.planId, months: i.months });
    return { method: 'card' as const, redirectUrl: `${url}${url.includes('?') ? '&' : '?'}${q}`, couponCode: coupon?.code ?? null, months: i.months, note: `No checkout da Lastlink escolha o período ${PERIOD_LABEL[i.months]?.toLowerCase()}${coupon ? ` e use o cupom ${coupon.code}` : ''}. Use o e-mail ${owner?.email ?? 'da sua conta'}.` };
  }

  if (!doc) throw invalid('Informe o CPF ou CNPJ de quem paga (o Pix exige)', { field: 'document' });
  // um Pix em aberto por vez: troca de plano/período anula o anterior
  for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
  const { inv } = createCycleInvoice(d, tenantId, { planId: i.planId, months: i.months, coupon, dueAt: d.clock.now() });
  audit(d, actor, 'billing.checkout.pix', tenantId, { planId: i.planId, months: i.months, invoiceId: inv.id });
  const b = await issuePix(d, inv.id);
  return { method: 'pix' as const, invoice: invoiceView(d, inv.id) ?? { id: b.invoiceId } };
}

/** Fatura com o Pix (copia e cola + QR) para a tela. */
export function invoiceView(d: Deps, invoiceId: string) {
  const inv = d.repos.invoices.get(invoiceId); const b = d.repos.billing.inv(invoiceId);
  if (!inv || !b) return null;
  const tz = d.config.tzOffsetMin;
  const expired = !!b.pixExpiresAt && b.pixExpiresAt < d.clock.now();
  return {
    id: inv.id, plan: inv.planLabel, amount: formatBRL(inv.amountCents), amountCents: inv.amountCents, base: formatBRL(b.baseCents), discount: b.discountCents ? formatBRL(b.discountCents) : null, coupon: b.couponCode,
    status: b.refundedAt ? 'refunded' : b.voidedAt ? 'void' : inv.status, due: ddmmyyyy(inv.dueDate, tz), method: b.method,
    pix: b.method === 'pix' && inv.status !== 'paid' && b.chargeId && b.chargeStatus === 'PENDING' && !expired ? { emv: b.pixEmv, qrUrl: b.pixQrUrl, expiresAt: b.pixExpiresAt } : null,
    pixExpired: b.method === 'pix' && inv.status !== 'paid' && (!b.chargeId || expired || (b.chargeStatus !== null && b.chargeStatus !== 'PENDING')),
  };
}

const STATUS: Record<string, string> = { trialing: 'Em teste grátis', active: 'Ativa', past_due: 'Pagamento em atraso', canceled: 'Cancelada' };

/** Estado da assinatura para a tela (status, próximo vencimento, Pix em aberto, alertas). */
export function billingStatus(d: Deps, tenantId: string) {
  const sub = d.repos.subscriptions.get(tenantId);
  const sb = subBillingOf(d, tenantId);
  if (!sub) return null;
  const tz = d.config.tzOffsetMin; const now = d.clock.now();
  const open = openInvoices(d, tenantId).sort((a, b) => a.i.dueDate - b.i.dueDate)[0];
  const coupon = sb.couponId ? d.repos.billing.coupon(sb.couponId) : null;
  const daysLeft = sub.status === 'trialing' && sb.trialEndsAt ? Math.max(0, Math.ceil((sb.trialEndsAt - now) / 86_400_000)) : null;
  const t = d.repos.tenants.get(tenantId);
  const lifetime = !!sb.lifetimeAt;
  return {
    status: sub.status, statusLabel: lifetime ? 'Acesso vitalício' : STATUS[sub.status] ?? sub.status, planId: sub.planId, method: sb.method,
    methodLabel: lifetime ? 'Gratuito (vitalício)' : sb.method === 'card' ? `Cartão${sub.cardLast4 ? ` •••• ${sub.cardLast4}` : ''}` : sb.method === 'pix' ? 'Pix' : sb.customPriceCents ? 'Valor combinado' : 'Manual (combinado com o Recuperafone)',
    /** condições especiais dadas pelo admin */
    lifetime, lifetimeSince: sb.lifetimeAt ? ddmmyyyy(sb.lifetimeAt, tz) : null,
    customPrice: sb.customPriceCents ? formatBRL(sb.customPriceCents) : null, customPriceCents: sb.customPriceCents ?? null,
    periodMonths: sb.periodMonths, periodLabel: PERIOD_LABEL[sb.periodMonths] ?? `${sb.periodMonths} meses`,
    nextDue: lifetime ? 'Vitalício' : sub.status === 'trialing' && sb.trialEndsAt ? ddmmyyyy(sb.trialEndsAt, tz) : ddmmyyyy(sub.periodEnd, tz),
    trialDaysLeft: daysLeft, cancelAtPeriodEnd: sb.cancelAtPeriodEnd, coupon: coupon ? { code: coupon.code, cyclesUsed: sb.couponCyclesUsed } : null,
    suspended: t?.status === 'suspended' && sb.suspendedByBilling, cyclesPaid: paidCycles(d, tenantId),
    openInvoice: open ? invoiceView(d, open.i.id) : null,
    alert: lifetime ? null : t?.status === 'suspended' && sb.suspendedByBilling ? 'Loja suspensa por falta de pagamento: pague para a IA voltar a atender.'
      : sub.status === 'past_due' ? 'Pagamento em atraso: regularize para não ter o atendimento suspenso.'
      : daysLeft != null ? `Seu teste grátis termina em ${daysLeft} dia(s). Escolha um plano para continuar.` : null,
  };
}

/** POST /billing/invoices/:id/pix — Pix da fatura (gera outro se o anterior expirou). */
export async function refreshPix(d: Deps, actor: Actor, invoiceId: string, document?: string) {
  const tenantId = tenantOf(actor);
  const inv = d.repos.invoices.get(invoiceId);
  if (!inv || inv.tenantId !== tenantId) throw new DomainError('NOT_FOUND', 'Fatura não encontrada');
  if (document) { const doc = validDocument(document); if (!doc) throw invalid('CPF ou CNPJ inválido', { field: 'document' }); saveSubBilling(d, { ...subBillingOf(d, tenantId), buyerDocument: doc }); }
  await issuePix(d, invoiceId);
  return invoiceView(d, invoiceId);
}

/** POST /billing/cancel — cancela no fim do período (o que já foi pago continua valendo). */
export async function cancelSubscription(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const sb = subBillingOf(d, tenantId);
  saveSubBilling(d, { ...sb, cancelAtPeriodEnd: true });
  for (const o of openInvoices(d, tenantId)) await voidInvoice(d, o.i.id);
  audit(d, actor, 'billing.cancel.requested', tenantId, { method: sb.method });
  return { ...billingStatus(d, tenantId), note: sb.method === 'card' ? 'No cartão, cancele também a recorrência na Lastlink (link no e-mail da compra) para não haver nova cobrança.' : null };
}
export function resumeSubscription(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  saveSubBilling(d, { ...subBillingOf(d, tenantId), cancelAtPeriodEnd: false });
  audit(d, actor, 'billing.cancel.undone', tenantId);
  return billingStatus(d, tenantId);
}
