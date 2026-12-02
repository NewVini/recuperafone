import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Deps } from '../shared';
import { audit } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError } from '../../domain/errors';
import { PERIOD_LABEL } from '../../domain/billing';
import { toLocal } from '../../domain/time';
import { lastlinkState, planWithConfig, saveSubBilling, subBillingOf } from './config';
import { markPaid, markRefunded } from './engine';

const safeEq = (a: string, b: string) => { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/**
 * POST /webhooks/lastlink — eventos da API (pix.paid, pix.refunded). Assinatura obrigatória:
 * X-Lastlink-Signature: t=<unix>,v1=hex(HMAC-SHA256(secret, "<t>.<corpo cru>")), até 5 min de diferença; idempotente pelo id.
 */
export function handleLastlinkApiWebhook(d: Deps, rawBody: string, headers: Record<string, string | undefined>) {
  const st = lastlinkState(d);
  if (!st.webhookSecretEnc) throw new DomainError('BAD_SIGNATURE', 'Webhook da Lastlink não configurado');
  const secret = d.cipher.decrypt(st.webhookSecretEnc);
  const sig = String(headers['x-lastlink-signature'] ?? '');
  const t = /(?:^|,)\s*t=(\d+)/.exec(sig)?.[1]; const v1 = /(?:^|,)\s*v1=([0-9a-f]+)/.exec(sig)?.[1];
  if (!t || !v1) throw new DomainError('BAD_SIGNATURE', 'Assinatura ausente');
  if (Math.abs(d.clock.now() / 1000 - Number(t)) > 300) throw new DomainError('REPLAY', 'Webhook fora da janela de tempo');
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  if (!safeEq(expected, v1)) throw new DomainError('BAD_SIGNATURE', 'Assinatura inválida');
  let ev: any; try { ev = JSON.parse(rawBody); } catch { throw new DomainError('VALIDATION', 'JSON inválido'); }
  const id = `api:${String(ev?.id ?? '')}`;
  if (!ev?.id || d.repos.billing.eventSeen(id)) return { ok: true, duplicate: true };
  const data = ev.data ?? {};
  const b = (data.chargeId && d.repos.billing.invByCharge(String(data.chargeId))) || (data.externalReference && d.repos.billing.inv(String(data.externalReference))) || null;
  let result = 'ignored';
  if (b && ev.type === 'pix.paid') { result = markPaid(d, b.invoiceId, 'pix.webhook').already ? 'already_paid' : 'paid'; }
  else if (b && ev.type === 'pix.refunded') { markRefunded(d, b.invoiceId, 'pix.refunded'); result = 'refunded'; }
  else if (!b) result = 'unknown_charge';
  d.repos.billing.saveEvent({ id, source: 'lastlink.api', type: String(ev.type), tenantId: b?.tenantId ?? null, result, payload: ev, at: d.clock.now() });
  return { ok: true, result };
}

/** Valor da Lastlink em reais (número ou texto "97,00") → centavos. */
const cents = (v: unknown) => { const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
const date = (v: unknown) => { const n = Date.parse(String(v ?? '')); return Number.isFinite(n) ? n : null; };

/** Qual loja é: pelo src do checkout (sessão), pela assinatura já conhecida ou pelo e-mail da dona. */
function resolveTenant(d: Deps, data: any) {
  const utm = data?.Utm ?? {};
  const src = String(utm.Src ?? utm.SRC ?? utm.src ?? '');
  const ses = src ? d.repos.billing.session(src) : null;
  if (ses) return { tenantId: ses.tenantId, session: ses };
  const subId = String(data?.Subscriptions?.[0]?.Id ?? '');
  const known = subId ? d.repos.billing.subByProviderRef(subId) : null;
  if (known) return { tenantId: known.tenantId, session: null };
  const email = String(data?.Buyer?.Email ?? '').trim().toLowerCase();
  const user = email ? d.repos.users.getByEmail(email) : null;
  if (user?.tenantId && user.role === 'owner') return { tenantId: user.tenantId, session: d.repos.billing.lastSession(user.tenantId) };
  // e-mail diferente do da conta: procura entre os pagadores já registrados
  const byBuyer = email ? d.repos.billing.subs().find((s) => (s.buyerEmail ?? '').toLowerCase() === email) : null;
  return byBuyer ? { tenantId: byBuyer.tenantId, session: d.repos.billing.lastSession(byBuyer.tenantId) } : null;
}

/** Plano do Recuperafone pela oferta da Lastlink (ou pela sessão do checkout). */
function resolvePlan(d: Deps, data: any, sessionPlan: string | null) {
  if (sessionPlan) return sessionPlan;
  const offerId = String(data?.Offer?.Id ?? '');
  const hit = offerId ? d.repos.billing.planConfigs().find((c) => c.lastlink.offerId === offerId) : null;
  return hit?.planId ?? null;
}

/**
 * POST /webhooks/lastlink/platform/:token — webhooks do painel da Lastlink (checkout e assinatura no cartão):
 * Purchase_Order_Confirmed, Recurrent_Payment, Subscription_Canceled, Subscription_Expired, Payment_Refund,
 * Payment_Chargeback… Não são assinados pela Lastlink: a URL carrega um segredo nosso. Idempotente pelo Id.
 */
export function handleLastlinkPlatformWebhook(d: Deps, token: string, body: any) {
  const expected = lastlinkState(d).platformToken;
  if (!expected || !safeEq(String(token ?? ''), expected)) throw new DomainError('NOT_FOUND', 'Webhook desconhecido');
  const event = String(body?.Event ?? body?.event ?? '');
  const id = `platform:${String(body?.Id ?? body?.id ?? '')}:${event}`;
  if (!body?.Id && !body?.id) throw new DomainError('VALIDATION', 'Evento sem Id');
  if (d.repos.billing.eventSeen(id)) return { ok: true, duplicate: true };
  const data = body?.Data ?? body?.data ?? {};
  const save = (result: string, tenantId: string | null) => { d.repos.billing.saveEvent({ id, source: 'lastlink.platform', type: event, tenantId, result, payload: body, at: d.clock.now() }); return { ok: true, result }; };
  if (body?.IsTest === true) return save('test', null);
  const who = resolveTenant(d, data);
  if (!who) return save('unknown_tenant', null);
  const { tenantId, session } = who;
  const purchase = data?.Purchase ?? {};
  const paymentId = String(purchase.PaymentId ?? '');
  const subRef = String(data?.Subscriptions?.[0]?.Id ?? '') || null;
  const sb = subBillingOf(d, tenantId);
  const sub = d.repos.subscriptions.get(tenantId);

  if (event === 'Purchase_Order_Confirmed' || event === 'Recurrent_Payment') {
    const planId = resolvePlan(d, data, session?.planId ?? null) ?? sub?.planId;
    if (!planId || !planWithConfig(d, planId)) return save('unknown_plan', tenantId);
    const months = Number(data?.Plan?.Recurrency ?? purchase.Recurrency ?? session?.periodMonths ?? sb.periodMonths ?? 1) || 1;
    const invoiceId = `inv_ll_${paymentId || id.slice(-24)}`.replace(/[^\w-]/g, '').slice(0, 64);
    if (!d.repos.invoices.get(invoiceId)) {
      const pc = planWithConfig(d, planId)!;
      const amount = cents(purchase?.Price?.Value) ?? cents(data?.Plan?.Amount) ?? pc.plan.priceCents ?? 0;
      const original = cents(purchase?.OriginalPrice?.Value) ?? amount;
      const now = d.clock.now(); const l = toLocal(now, d.config.tzOffsetMin);
      const inv: E.Invoice = { id: invoiceId, tenantId, period: `${l.getUTCFullYear()}-${String(l.getUTCMonth() + 1).padStart(2, '0')}`, planLabel: `${pc.plan.name} · ${PERIOD_LABEL[months] ?? `${months} meses`}`, leads: 0, amountCents: amount, method: 'Cartão', dueDate: date(purchase.PaymentDate) ?? now, status: 'pending', paidAt: null, createdAt: now };
      const coupon = purchase.Coupon ? d.repos.billing.couponByCode(String(purchase.Coupon).toUpperCase()) : null;
      d.uow.transaction(() => {
        d.repos.invoices.insert(inv);
        d.repos.billing.saveInv({ invoiceId, tenantId, planId, method: 'card', couponId: coupon?.id ?? null, providerPaymentId: paymentId || null, chargeId: null, chargeStatus: null, pixEmv: null, pixQrUrl: null, pixExpiresAt: null, periodMonths: months, baseCents: original, discountCents: Math.max(0, original - amount), couponCode: purchase.Coupon ? String(purchase.Coupon) : null, refundedAt: null, voidedAt: null, lastCheckAt: null });
      });
    }
    const card = (Array.isArray(purchase.Parts) ? purchase.Parts : []).find((p: any) => p?.Card)?.Card ?? null;
    const r = markPaid(d, invoiceId, `card.${event}`, { periodEnd: date(purchase.NextBilling), cardLast4: card?.LastDigits ? String(card.LastDigits).slice(-4) : null, cardBrand: card?.Brand ? String(card.Brand) : null, providerRef: subRef });
    if (session && !session.completedAt) d.repos.billing.saveSession({ ...session, completedAt: d.clock.now() });
    // a forma de pagamento passa a ser cartão (o Pix em aberto, se houver, não vale mais)
    return save(r.already ? 'already_paid' : 'paid', tenantId);
  }
  if (sb.lifetimeAt && (event === 'Subscription_Canceled' || event === 'Subscription_Expired')) return save('lifetime_ignored', tenantId); // acesso vitalício não cai
  if (event === 'Subscription_Canceled') {
    saveSubBilling(d, { ...sb, cancelAtPeriodEnd: true, providerRef: subRef ?? sb.providerRef });
    audit(d, null, 'billing.card.canceled', tenantId, { reason: data?.Subscriptions?.[0]?.CancellationReason ?? null }, tenantId);
    d.events.publish({ type: 'BillingUpdated', tenantId, reason: 'canceled', at: d.clock.now() });
    return save('cancel_at_period_end', tenantId);
  }
  if (event === 'Subscription_Expired') {
    if (sub && sub.status === 'active') d.repos.subscriptions.upsert({ ...sub, status: 'past_due' });
    d.events.publish({ type: 'BillingUpdated', tenantId, reason: 'past_due', at: d.clock.now() });
    return save('past_due', tenantId);
  }
  if (event === 'Payment_Refund' || event === 'Payment_Chargeback') {
    const inv = paymentId ? d.repos.invoices.get(`inv_ll_${paymentId}`.replace(/[^\w-]/g, '').slice(0, 64)) : null;
    if (inv) markRefunded(d, inv.id, event);
    return save(inv ? 'refunded' : 'unknown_payment', tenantId);
  }
  return save('ignored', tenantId);
}
