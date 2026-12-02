import type { Deps } from '../shared';
import { audit } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError } from '../../domain/errors';
import { PERIOD_LABEL, addMonths, commissionFor, couponAppliesToCycle, quote, type BillingMethod, type Coupon, type InvBilling } from '../../domain/billing';
import { toLocal } from '../../domain/time';
import { billingSettings, lastlinkApi, lastlinkState, planWithConfig, saveLastlinkState, saveSubBilling, subBillingOf } from './config';

/**
 * Motor de cobrança do SaaS.
 * - Pix: a cada ciclo geramos a cobrança na Lastlink (alguns dias antes do vencimento), já com o desconto do Pix e
 *   o cupom; o pagamento chega pelo webhook `pix.paid` ou pela conferência periódica (funciona sem URL pública).
 * - Cartão: a Lastlink renova sozinha no checkout dela; os webhooks do painel dela registram cada pagamento aqui.
 * - Vencida: assinatura "em atraso"; depois de N dias, a loja é suspensa (volta sozinha quando pagar).
 * Assinaturas "manual" (cortesia, contrato, lojas antigas) ficam por conta do admin.
 */
const DAY = 86_400_000;
const periodOf = (ts: number, tz: number) => { const l = toLocal(ts, tz); return `${l.getUTCFullYear()}-${String(l.getUTCMonth() + 1).padStart(2, '0')}`; };
const ownerOf = (d: Deps, tenantId: string) => d.repos.users.listByTenant(tenantId).find((u) => u.role === 'owner') ?? null;
const notify = (d: Deps, tenantId: string, reason: string) => d.events.publish({ type: 'BillingUpdated', tenantId, reason, at: d.clock.now() });

/** Quantos ciclos de assinatura a loja já pagou (para cupom "por N ciclos" e comissão "por N meses"). */
export function paidCycles(d: Deps, tenantId: string) {
  return d.repos.billing.invsByTenant(tenantId).filter((b) => !b.voidedAt && !b.refundedAt && d.repos.invoices.get(b.invoiceId)?.status === 'paid').length;
}

/** Faturas de assinatura em aberto (não pagas, não anuladas). */
export function openInvoices(d: Deps, tenantId: string) {
  return d.repos.billing.invsByTenant(tenantId).filter((b) => !b.voidedAt).map((b) => ({ b, i: d.repos.invoices.get(b.invoiceId)! })).filter((x) => x.i && x.i.status !== 'paid');
}

export function quoteFor(d: Deps, planId: string, months: number, method: BillingMethod, coupon: Coupon | null, cycleIndex = 0) {
  const pc = planWithConfig(d, planId);
  if (!pc || pc.plan.priceCents == null) throw new DomainError('VALIDATION', 'Plano sem preço definido');
  return quote(pc.plan.priceCents, pc.cfg, months, method, billingSettings(d), coupon, cycleIndex);
}

/** Fatura de um ciclo (Pix). A cobrança na Lastlink é gerada em seguida (issuePix). */
export function createCycleInvoice(d: Deps, tenantId: string, o: { planId: string; months: number; coupon: Coupon | null; dueAt: number }) {
  const pc = planWithConfig(d, o.planId)!;
  const q = quoteFor(d, o.planId, o.months, 'pix', o.coupon, paidCycles(d, tenantId));
  const now = d.clock.now();
  const inv: E.Invoice = { id: d.ids.next('inv'), tenantId, period: periodOf(o.dueAt, d.config.tzOffsetMin), planLabel: `${pc.plan.name} · ${PERIOD_LABEL[o.months] ?? `${o.months} meses`}`, leads: 0, amountCents: q.totalCents, method: 'Pix', dueDate: o.dueAt, status: 'pending', paidAt: null, createdAt: now };
  const b: InvBilling = { invoiceId: inv.id, tenantId, planId: o.planId, method: 'pix', couponId: q.couponApplies ? o.coupon?.id ?? null : null, providerPaymentId: null, chargeId: null, chargeStatus: null, pixEmv: null, pixQrUrl: null, pixExpiresAt: null, periodMonths: o.months, baseCents: q.baseCents, discountCents: q.baseCents - q.totalCents, couponCode: q.couponApplies ? o.coupon?.code ?? null : null, refundedAt: null, voidedAt: null, lastCheckAt: null };
  d.uow.transaction(() => { d.repos.invoices.insert(inv); d.repos.billing.saveInv(b); });
  return { inv, b };
}

/** Fatura manual (preço combinado com o admin ou cobrança avulsa): paga fora da Lastlink, o admin dá a baixa. */
export function createManualInvoice(d: Deps, tenantId: string, o: { planId: string; months: number; amountCents: number; dueAt: number; label?: string | null }) {
  const pc = planWithConfig(d, o.planId);
  const now = d.clock.now();
  const inv: E.Invoice = { id: d.ids.next('inv'), tenantId, period: periodOf(o.dueAt, d.config.tzOffsetMin), planLabel: o.label?.trim() || `${pc?.plan.name ?? o.planId} · ${PERIOD_LABEL[o.months] ?? `${o.months} meses`} · valor combinado`, leads: 0, amountCents: o.amountCents, method: 'Combinado', dueDate: o.dueAt, status: 'pending', paidAt: null, createdAt: now };
  const b: InvBilling = { invoiceId: inv.id, tenantId, planId: o.planId, method: 'manual', couponId: null, providerPaymentId: null, chargeId: null, chargeStatus: null, pixEmv: null, pixQrUrl: null, pixExpiresAt: null, periodMonths: o.months, baseCents: o.amountCents, discountCents: 0, couponCode: null, refundedAt: null, voidedAt: null, lastCheckAt: null };
  d.uow.transaction(() => { d.repos.invoices.insert(inv); d.repos.billing.saveInv(b); });
  return { inv, b };
}

/** Gera (ou regenera, se expirou) a cobrança Pix da fatura na Lastlink. */
export async function issuePix(d: Deps, invoiceId: string): Promise<InvBilling> {
  const b = d.repos.billing.inv(invoiceId);
  const inv = d.repos.invoices.get(invoiceId);
  if (!b || !inv) throw new DomainError('NOT_FOUND', 'Fatura não encontrada');
  if (inv.status === 'paid') return b;
  if (b.method !== 'pix') throw new DomainError('CONFLICT', 'Esta fatura tem valor combinado: o pagamento é feito direto com o Recuperafone');
  const fresh = b.chargeId && b.chargeStatus === 'PENDING' && (!b.pixExpiresAt || b.pixExpiresAt > d.clock.now() + 60_000);
  if (fresh) return b;
  const api = lastlinkApi(d);
  if (!api) throw new DomainError('CONFLICT', 'Pagamento por Pix indisponível no momento: a Lastlink ainda não foi configurada');
  const pc = planWithConfig(d, b.planId);
  const pixPlan = pc?.cfg.lastlink.pixPlans?.[String(b.periodMonths)];
  const st = lastlinkState(d);
  const pixOfferId = pixPlan?.offerId ?? st.pixOfferId;
  if (!pixPlan || !pixOfferId) throw new DomainError('CONFLICT', 'O catálogo ainda não foi sincronizado com a Lastlink (painel admin → Cobrança → Sincronizar)');
  const sb = subBillingOf(d, inv.tenantId);
  const owner = ownerOf(d, inv.tenantId);
  const tenant = d.repos.tenants.get(inv.tenantId);
  if (!sb.buyerDocument) throw new DomainError('VALIDATION', 'Informe o CPF ou CNPJ de quem paga para gerar o Pix');
  // nova chave só quando a cobrança anterior expirou/foi cancelada (a mesma chave devolveria o Pix vencido)
  const idem = b.chargeId ? `rf-${invoiceId}-apos-${b.chargeId}` : `rf-${invoiceId}`;
  const coupon = b.couponId ? d.repos.billing.coupon(b.couponId) : null;
  const llCoupon = coupon ? coupon.lastlink[pixOfferId] : undefined;
  const body: Record<string, unknown> = {
    type: 'pix', offerId: pixOfferId, planId: pixPlan.planId,
    buyer: { email: sb.buyerEmail ?? owner?.email, document: sb.buyerDocument, name: sb.buyerName ?? owner?.name ?? tenant?.name ?? null, phone: owner?.phone ? String(owner.phone).replace(/\D/g, '') : null },
    externalReference: invoiceId, metadata: { tenantId: inv.tenantId, planId: b.planId, months: b.periodMonths }, pix: { pixMode: 'manual' },
    ...(llCoupon ? { couponId: llCoupon } : {}),
  };
  const r = await api.createCharge(body, idem);
  const next: InvBilling = { ...b, chargeId: String(r.chargeId), chargeStatus: String(r.status ?? 'PENDING'), pixEmv: r.pix?.emv ?? null, pixQrUrl: r.pix?.qrCode ?? null, pixExpiresAt: r.pix?.expiresAt ? Date.parse(r.pix.expiresAt) : null, lastCheckAt: d.clock.now() };
  d.repos.billing.saveInv(next);
  audit(d, null, 'billing.pix.issued', invoiceId, { chargeId: next.chargeId, amountCents: inv.amountCents }, inv.tenantId);
  notify(d, inv.tenantId, 'pix_issued');
  return next;
}

/**
 * Pagamento confirmado (Pix pelo webhook/conferência, cartão pelo webhook do painel, ou admin): fatura paga, período
 * renovado, cupom contado, loja reativada se a cobrança tinha suspendido e comissão do afiliado. Idempotente.
 */
export function markPaid(d: Deps, invoiceId: string, via: string, extra: { periodEnd?: number | null; cardLast4?: string | null; cardBrand?: string | null; providerRef?: string | null } = {}) {
  const inv = d.repos.invoices.get(invoiceId);
  const b = d.repos.billing.inv(invoiceId);
  if (!inv) throw new DomainError('NOT_FOUND', 'Fatura não encontrada');
  if (inv.status === 'paid') return { already: true };
  const now = d.clock.now();
  const cyclesBefore = paidCycles(d, inv.tenantId);
  d.uow.transaction(() => {
    d.repos.invoices.update({ ...inv, status: 'paid', paidAt: now });
    if (!b) return; // fatura antiga (consumo de leads): só marca paga
    d.repos.billing.saveInv({ ...b, chargeStatus: b.chargeId ? 'PAID' : b.chargeStatus, voidedAt: null });
    const sub = d.repos.subscriptions.get(inv.tenantId);
    const sb = subBillingOf(d, inv.tenantId);
    if (sb.lifetimeAt) return; // acesso vitalício: só registra o pagamento, o período não muda
    // renova a partir do fim do período atual (pagou adiantado), do fim do teste grátis (pagou o Pix durante o teste:
    // não perde os dias que faltam; no cartão vale a data da Lastlink) ou de hoje (estava vencida)
    const start = sub && sub.status === 'active' && sub.periodEnd > now ? sub.periodEnd
      : sub && sub.status === 'trialing' && !extra.periodEnd && sb.trialEndsAt && sb.trialEndsAt > now ? sb.trialEndsAt
      : now;
    const end = extra.periodEnd && extra.periodEnd > now ? extra.periodEnd : addMonths(start, b.periodMonths);
    const method = b.method === 'manual' ? (sb.method === 'manual' ? 'manual' : sb.method) : b.method;
    if (sub) d.repos.subscriptions.upsert({ ...sub, planId: b.planId, status: 'active', periodStart: start, periodEnd: end, paymentMethod: method === 'card' ? 'Cartão' : method === 'pix' ? 'Pix' : sub.paymentMethod, cardLast4: extra.cardLast4 ?? (method === 'card' ? sub.cardLast4 : null) });
    const newCoupon = b.couponId && b.couponId !== sb.couponId;
    if (newCoupon) d.repos.billing.bumpRedemption(b.couponId!);
    saveSubBilling(d, { ...sb, method, periodMonths: b.periodMonths, couponId: b.couponId ?? sb.couponId, couponCyclesUsed: newCoupon ? 1 : sb.couponCyclesUsed + (b.couponId ? 1 : 0), trialEndsAt: null, cancelAtPeriodEnd: method === 'card' ? false : sb.cancelAtPeriodEnd, canceledAt: null, providerRef: extra.providerRef ?? sb.providerRef, cardBrand: extra.cardBrand ?? sb.cardBrand, suspendedByBilling: false });
    // suspensa pela cobrança: volta a funcionar na hora
    const t = d.repos.tenants.get(inv.tenantId);
    if (t && t.status === 'suspended' && sb.suspendedByBilling) d.repos.tenants.update({ ...t, status: 'active' });
    // afiliado que indicou a loja
    if (sb.affiliateId && !d.repos.billing.commissionByInvoice(invoiceId)) {
      const a = d.repos.billing.affiliate(sb.affiliateId);
      const c = a ? commissionFor(a, inv.amountCents, cyclesBefore) : null;
      if (a && c) d.repos.billing.saveCommission({ id: d.ids.next('com'), affiliateId: a.id, tenantId: inv.tenantId, invoiceId, baseCents: inv.amountCents, pct: c.pct, amountCents: c.amountCents, status: 'pending', createdAt: now, paidAt: null, note: null });
    }
  });
  audit(d, null, 'billing.invoice.paid', invoiceId, { via, amountCents: inv.amountCents }, inv.tenantId);
  notify(d, inv.tenantId, 'paid');
  return { already: false };
}

/** Anula uma fatura em aberto (troca de plano/forma de pagamento) e cancela o Pix na Lastlink. */
export async function voidInvoice(d: Deps, invoiceId: string) {
  const b = d.repos.billing.inv(invoiceId);
  if (!b || b.voidedAt) return;
  if (b.chargeId && b.chargeStatus === 'PENDING') { try { await lastlinkApi(d)?.cancelCharge(b.chargeId); } catch (e) { d.logger.warn('lastlink cancel failed', { err: String(e) }); } }
  d.repos.billing.saveInv({ ...b, voidedAt: d.clock.now(), chargeStatus: b.chargeId ? 'CANCELLED' : b.chargeStatus });
}

/** Reembolso/chargeback: fatura estornada, comissão cancelada; se era o período atual, a assinatura cai. */
export function markRefunded(d: Deps, invoiceId: string, via: string) {
  const b = d.repos.billing.inv(invoiceId);
  if (!b || b.refundedAt) return;
  const now = d.clock.now();
  d.uow.transaction(() => {
    d.repos.billing.saveInv({ ...b, refundedAt: now });
    const c = d.repos.billing.commissionByInvoice(invoiceId);
    if (c && c.status === 'pending') d.repos.billing.saveCommission({ ...c, status: 'canceled', note: 'Pagamento estornado' });
    const sub = d.repos.subscriptions.get(b.tenantId);
    if (subBillingOf(d, b.tenantId).lifetimeAt) return; // acesso vitalício continua valendo
    if (sub && sub.status !== 'canceled') d.repos.subscriptions.upsert({ ...sub, status: 'canceled', periodEnd: Math.min(sub.periodEnd, now) });
    saveSubBilling(d, { ...subBillingOf(d, b.tenantId), canceledAt: now, cancelAtPeriodEnd: false });
  });
  audit(d, null, 'billing.invoice.refunded', invoiceId, { via }, b.tenantId);
  notify(d, b.tenantId, 'refunded');
}

/** Um ciclo do motor (a cada tick do worker). Cada loja isolada: erro numa não para as outras. */
export async function runBilling(d: Deps) {
  const s = billingSettings(d);
  const now = d.clock.now();
  const out = { issued: 0, overdue: 0, suspended: 0, canceled: 0, reconciled: 0 };
  for (const sub of d.repos.subscriptions.all()) {
    const sb = d.repos.billing.sub(sub.tenantId);
    if (!sb) continue; // manual (sem registro): o admin cuida
    if (sb.lifetimeAt) continue; // acesso vitalício gratuito: nada a cobrar
    try {
      // teste grátis acabou sem pagamento
      if (sub.status === 'trialing' && sb.trialEndsAt && sb.trialEndsAt < now) {
        d.repos.subscriptions.upsert({ ...sub, status: 'past_due', periodEnd: sb.trialEndsAt });
        audit(d, null, 'billing.trial.ended', sub.tenantId, {}, sub.tenantId); notify(d, sub.tenantId, 'trial_ended');
        continue;
      }
      // cancelada no fim do período
      if (sb.cancelAtPeriodEnd && sub.periodEnd < now && sub.status !== 'canceled') {
        d.repos.subscriptions.upsert({ ...sub, status: 'canceled' });
        saveSubBilling(d, { ...sb, canceledAt: now });
        for (const o of openInvoices(d, sub.tenantId)) await voidInvoice(d, o.i.id);
        out.canceled++; audit(d, null, 'billing.canceled', sub.tenantId, {}, sub.tenantId); notify(d, sub.tenantId, 'canceled');
        continue;
      }
      // Pix: gera a cobrança do próximo ciclo alguns dias antes do vencimento
      if (sb.method === 'pix' && (sub.status === 'active' || sub.status === 'past_due') && !sb.cancelAtPeriodEnd && sub.periodEnd - s.renewalLeadDays * DAY <= now && !openInvoices(d, sub.tenantId).length) {
        const coupon = sb.couponId ? d.repos.billing.coupon(sb.couponId) : null;
        const applies = coupon && couponAppliesToCycle(coupon, sb.couponCyclesUsed) ? coupon : null;
        const { inv } = createCycleInvoice(d, sub.tenantId, { planId: sub.planId, months: sb.periodMonths || 1, coupon: applies, dueAt: Math.max(sub.periodEnd, now) });
        out.issued++;
        try { await issuePix(d, inv.id); } catch (e) { d.logger.warn('billing pix issue failed', { tenantId: sub.tenantId, err: String(e) }); }
      }
      // preço combinado (manual): a fatura do próximo ciclo aparece para a loja alguns dias antes do vencimento
      if (sb.method === 'manual' && sb.customPriceCents && sub.status === 'active' && !sb.cancelAtPeriodEnd && sub.periodEnd - s.renewalLeadDays * DAY <= now && !openInvoices(d, sub.tenantId).length) {
        const months = sb.periodMonths || 1;
        createManualInvoice(d, sub.tenantId, { planId: sub.planId, months, amountCents: sb.customPriceCents * months, dueAt: Math.max(sub.periodEnd, now) });
        out.issued++; notify(d, sub.tenantId, 'invoice_issued');
      }
      // vencidas
      for (const o of openInvoices(d, sub.tenantId)) {
        if (o.i.status === 'pending' && o.i.dueDate + s.graceDays * DAY < now) { d.repos.invoices.update({ ...o.i, status: 'overdue' }); out.overdue++; notify(d, sub.tenantId, 'overdue'); }
      }
      const fresh = d.repos.subscriptions.get(sub.tenantId)!;
      if (fresh.status === 'active' && fresh.periodEnd + s.graceDays * DAY < now && sb.method !== 'manual') {
        d.repos.subscriptions.upsert({ ...fresh, status: 'past_due' }); notify(d, sub.tenantId, 'past_due');
      }
      // em atraso há muito tempo: suspende a loja (a IA para) até pagar
      const t = d.repos.tenants.get(sub.tenantId);
      const late = d.repos.subscriptions.get(sub.tenantId)!;
      if (s.autoSuspend && late.status === 'past_due' && t?.status === 'active' && late.periodEnd + s.suspendAfterDays * DAY < now) {
        d.repos.tenants.update({ ...t, status: 'suspended' });
        saveSubBilling(d, { ...subBillingOf(d, sub.tenantId), suspendedByBilling: true });
        out.suspended++; audit(d, null, 'billing.suspended', sub.tenantId, { daysLate: Math.floor((now - late.periodEnd) / DAY) }, sub.tenantId); notify(d, sub.tenantId, 'suspended');
      }
    } catch (e) { d.logger.error('billing tick failed', { tenantId: sub.tenantId, err: String(e) }); }
  }
  out.reconciled = await reconcilePix(d);
  return out;
}

/** Confere na Lastlink os Pix pendentes (a cada ~2 min por cobrança): garante a baixa mesmo sem webhook público. */
export async function reconcilePix(d: Deps, force = false) {
  const api = lastlinkApi(d);
  if (!api) return 0;
  const now = d.clock.now();
  let n = 0;
  for (const b of d.repos.billing.pendingCharges()) {
    if (!force && b.lastCheckAt && b.lastCheckAt > now - 120_000) continue;
    try {
      const r = await api.charge(b.chargeId!);
      d.repos.billing.saveInv({ ...b, chargeStatus: String(r.status ?? b.chargeStatus), lastCheckAt: now, pixQrUrl: r.pix?.qrCode ?? (r.status === 'PENDING' ? b.pixQrUrl : null) });
      if (r.status === 'PAID') { markPaid(d, b.invoiceId, 'pix.conferencia'); n++; }
    } catch (e) { d.repos.billing.saveInv({ ...b, lastCheckAt: now }); d.logger.warn('lastlink charge check failed', { err: String(e) }); }
  }
  if (n) saveLastlinkState(d, { lastError: null });
  return n;
}
