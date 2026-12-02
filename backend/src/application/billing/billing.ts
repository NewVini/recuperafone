import type { Deps, Actor } from '../shared';
import { billingStatus, billingOptions } from './checkout';
import { tenantOf, requireFound, thisMonth, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { formatBRL, formatInt } from '../../domain/money';
import { ddmmyyyy, ddmm, MONTHS, toLocal } from '../../domain/time';
import type * as E from '../../domain/entities';

const STATUS_LABEL: Record<string, string> = { paid: 'Paga', pending: 'Pendente', overdue: 'Vencida' };
const monthName = (period: string) => { const [y, m] = period.split('-').map(Number); return `${MONTHS[m - 1]}/${y}`; };

export function invoiceDto(i: E.Invoice, cap: number | null, extraCents: number, isCurrent: boolean, tz: number) {
  const over = cap != null && i.leads > cap ? i.leads - cap : 0;
  return { id: i.id, period: i.period, month: monthName(i.period), monthShort: `${monthName(i.period).slice(0, 3)}/${i.period.slice(0, 4)}`, plan: i.planLabel, leads: isCurrent ? `${formatInt(i.leads)} (parcial)` : formatInt(i.leads), overage: over ? `${over} × ${formatBRL(extraCents)}` : '—', amount: formatBRL(i.amountCents), amountCents: i.amountCents, method: i.method, status: i.status, statusLabel: STATUS_LABEL[i.status], due: ddmm(i.dueDate, tz) };
}

/** GET /billing/subscription — uso de leads, plano, política de excedente e pagamento. */
export function getSubscription(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const sub = requireFound(d.repos.subscriptions.get(tenantId), 'Assinatura');
  const plan = requireFound(d.repos.plans.get(sub.planId), 'Plano');
  const month = thisMonth(d); const tz = d.config.tzOffsetMin;
  const used = d.repos.stats.leadCount(tenantId, month);
  const now = toLocal(d.clock.now(), tz);
  const dayOfMonth = now.getUTCDate();
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const forecast = Math.round((used / Math.max(1, dayOfMonth)) * daysInMonth / 10) * 10;
  const renew = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 12) - tz * 60_000;
  const plans = d.repos.plans.list();
  return {
    billing: billingStatus(d, tenantId), options: billingOptions(d),
    plan: { id: plan.id, name: plan.name, cap: plan.leadCap, price: plan.priceCents != null ? formatBRL(plan.priceCents) : 'Sob consulta', extra: formatBRL(plan.extraCents) },
    usage: { used, usedLabel: formatInt(used), cap: plan.leadCap, capLabel: plan.leadCap ? formatInt(plan.leadCap) : '∞', pct: plan.leadCap ? Math.round((used / plan.leadCap) * 100) : 0, remaining: plan.leadCap ? Math.max(0, plan.leadCap - used) : null, forecast, forecastLabel: `≈ ${formatInt(forecast)} leads`, monthName: MONTHS[now.getUTCMonth()].toLowerCase(), renewsAt: ddmmyyyy(renew, tz), renewsShort: ddmm(renew, tz) },
    overagePolicy: sub.overagePolicy,
    payment: { method: sub.paymentMethod, cardLast4: sub.cardLast4, label: sub.cardLast4 ? `Cartão •••• ${sub.cardLast4}` : sub.paymentMethod, cardExp: sub.cardExp ?? null, detail: sub.cardExp ? `Vence ${sub.cardExp} · cobrança todo dia 1º` : 'Cobrança automática todo dia 1º' },
    plans: plans.map((p) => ({ id: p.id, name: p.name, cap: p.leadCap, priceCents: p.priceCents, price: p.priceCents != null ? `R$ ${formatInt(p.priceCents / 100)}` : 'Consulte', extra: formatBRL(p.extraCents), perLead: p.priceCents != null && p.leadCap ? formatBRL(Math.round(p.priceCents / p.leadCap)) : null, description: p.description, current: p.id === plan.id })),
  };
}

/** PUT /billing/plan */
export function changePlan(d: Deps, actor: Actor, planId: string) {
  const tenantId = tenantOf(actor);
  const plan = requireFound(d.repos.plans.get(planId), 'Plano');
  if (plan.leadCap == null) throw new DomainError('VALIDATION', 'O plano Sob medida é contratado com o time comercial');
  const sub = requireFound(d.repos.subscriptions.get(tenantId), 'Assinatura');
  if (sub.planId === planId) return getSubscription(d, actor);
  // quem paga pela Lastlink troca de plano pelo checkout (o novo valor só vale pagando); a troca direta fica para
  // lojas em teste e as combinadas com o admin
  const sbx = d.repos.billing.sub(tenantId);
  if (sbx?.lifetimeAt || sbx?.customPriceCents) throw new DomainError('CONFLICT', 'Seu plano tem condição especial combinada com o Recuperafone: fale com o suporte para trocar.');
  const method = sbx?.method;
  if ((method === 'pix' || method === 'card') && (sub.status === 'active' || sub.status === 'past_due'))
    throw new DomainError('CONFLICT', 'Para trocar de plano, use "Mudar plano ou pagamento" no topo da tela: o novo plano vale a partir do pagamento.');
  const from = sub.planId;
  d.repos.subscriptions.upsert({ ...sub, planId });
  audit(d, actor, 'billing.plan.change', tenantId, { from, to: planId });
  return getSubscription(d, actor);
}

/** PUT /billing/overage-policy */
export function setOveragePolicy(d: Deps, actor: Actor, policy: string) {
  if (policy !== 'charge_extra' && policy !== 'pause_ai') throw invalid('Política inválida');
  const tenantId = tenantOf(actor);
  const sub = requireFound(d.repos.subscriptions.get(tenantId), 'Assinatura');
  d.repos.subscriptions.upsert({ ...sub, overagePolicy: policy });
  audit(d, actor, 'billing.overage.change', tenantId, { policy });
  return { overagePolicy: policy };
}

/** GET /billing/invoices */
export function listInvoices(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const sub = d.repos.subscriptions.get(tenantId);
  const month = thisMonth(d);
  return { items: d.repos.invoices.listByTenant(tenantId).map((i) => { const p = d.repos.plans.list().find((x) => x.name === i.planLabel); return invoiceDto(i, p?.leadCap ?? null, p?.extraCents ?? 0, i.period === month, d.config.tzOffsetMin); }), policy: sub?.overagePolicy };
}

/** POST /webhooks/payments — HMAC + anti-replay verificados pelo PaymentGateway; idempotente. */
export function handlePaymentWebhook(d: Deps, rawBody: string, headers: Record<string, string | undefined>) {
  const ev = d.payments.verifyWebhook(rawBody, headers);
  if (d.repos.nonces.seen('payments', ev.nonce)) throw new DomainError('REPLAY', 'Webhook repetido');
  d.repos.nonces.add('payments', ev.nonce, d.clock.now());
  const inv = d.repos.invoices.get(ev.invoiceId);
  if (!inv) throw new DomainError('NOT_FOUND', 'Fatura não encontrada');
  if (ev.status === 'paid' && inv.status !== 'paid') {
    d.repos.invoices.update({ ...inv, status: 'paid', paidAt: d.clock.now() });
    const sub = d.repos.subscriptions.get(inv.tenantId);
    if (sub && sub.status === 'past_due') d.repos.subscriptions.upsert({ ...sub, status: 'active' });
    audit(d, null, 'invoice.paid', inv.id, { via: 'webhook' }, inv.tenantId);
  }
  return { ok: true, invoiceId: inv.id, status: ev.status };
}
