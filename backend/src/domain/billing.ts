/**
 * Cobrança do SaaS (assinatura das lojas): preço por período, desconto do Pix, cupons, comissão de afiliados.
 * Regras puras — quem cobra é a Lastlink (cartão no checkout dela; Pix por cobrança gerada pela API a cada ciclo).
 */
export type BillingMethod = 'card' | 'pix';
export type SubMethod = BillingMethod | 'manual';
export const PERIODS = [1, 3, 6, 12] as const;
export type PeriodMonths = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<number, string> = { 1: 'Mensal', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };
/** A Lastlink não aceita cobrança abaixo de R$ 5 (inclusive com cupom). */
export const MIN_CHARGE_CENTS = 500;

export interface PlanPeriod { months: PeriodMonths; discountPct: number }
/** Configuração de cobrança do plano (o plano em si — nome, preço mensal, leads — fica na tabela de planos). */
export interface PlanBilling {
  planId: string; active: boolean; public: boolean; features: string[]; periods: PlanPeriod[];
  /** desconto do Pix deste plano; null = o padrão do sistema */
  pixDiscountPct: number | null;
  /** dias de teste deste plano; null = o padrão do sistema */
  trialDays: number | null;
  /** ids na Lastlink: oferta de assinatura (cartão) e seus planos por período; planos da oferta Pix por período */
  /** Pix: uma oferta de pagamento único por período (a Lastlink aceita um só preço ativo nesse tipo de oferta) */
  lastlink: { offerId?: string; checkoutUrl?: string; plans?: Record<string, string>; amounts?: Record<string, number>; pixPlans?: Record<string, { offerId?: string; planId: string; amount: number }> };
}
export interface SubBilling {
  tenantId: string; periodMonths: number; method: SubMethod;
  /** id da assinatura na Lastlink (cartão) */
  providerRef: string | null;
  couponId: string | null; couponCyclesUsed: number; cancelAtPeriodEnd: boolean;
  trialEndsAt: number | null; canceledAt: number | null;
  buyerName: string | null; buyerEmail: string | null; buyerDocument: string | null;
  cardBrand: string | null;
  /** afiliado que indicou a loja (atribuído no cadastro pelo link) */
  affiliateId: string | null; referredAt: number | null;
  /** a loja foi suspensa pela cobrança (volta sozinha quando pagar) */
  suspendedByBilling: boolean;
  /** acesso vitalício gratuito liberado pelo admin (quando; null = não tem). O motor de cobrança não mexe nela. */
  lifetimeAt?: number | null; lifetimeNote?: string | null;
  /** preço mensal combinado com o admin (substitui o do plano; cobrança manual, fora da Lastlink) */
  customPriceCents?: number | null;
  updatedAt: number;
}
/** Fim "vitalício" do período da assinatura. */
export const LIFETIME_END = Date.UTC(2099, 11, 31, 12);
export interface InvBilling {
  invoiceId: string; tenantId: string; planId: string; method: SubMethod; couponId: string | null;
  /** id do pagamento na Lastlink (cartão: Purchase.PaymentId) */
  providerPaymentId: string | null;
  chargeId: string | null; chargeStatus: string | null;
  pixEmv: string | null; pixQrUrl: string | null; pixExpiresAt: number | null;
  periodMonths: number; baseCents: number; discountCents: number; couponCode: string | null;
  refundedAt: number | null; voidedAt: number | null; lastCheckAt: number | null;
}
export type CouponDuration = 'once' | 'repeating' | 'forever';
export interface Coupon {
  id: string; code: string; kind: 'percent' | 'fixed';
  /** percent: 1–100; fixed: centavos */
  value: number;
  duration: CouponDuration; durationCycles: number | null;
  methods: 'any' | BillingMethod; planIds: string[];
  validFrom: number | null; validUntil: number | null; maxRedemptions: number | null; redemptions: number;
  active: boolean; note: string;
  /** cupom espelhado na Lastlink: offerId → couponId */
  lastlink: Record<string, string>;
  createdAt: number;
}
export interface Affiliate {
  id: string; code: string; name: string; email: string | null; phone: string | null; document: string | null; pixKey: string | null;
  commissionPct: number; commissionDuration: 'first' | 'months' | 'forever'; commissionMonths: number | null;
  active: boolean; clicks: number; note: string; createdAt: number;
}
export interface Commission {
  id: string; affiliateId: string; tenantId: string; invoiceId: string; baseCents: number; pct: number; amountCents: number;
  status: 'pending' | 'paid' | 'canceled'; createdAt: number; paidAt: number | null; note: string | null;
}
export interface CheckoutSession { id: string; tenantId: string; planId: string; periodMonths: number; method: BillingMethod; couponId: string | null; createdAt: number; completedAt: number | null }

export interface BillingSettings {
  trialDays: number; graceDays: number; suspendAfterDays: number; autoSuspend: boolean;
  /** quantos dias antes do vencimento a cobrança Pix do próximo ciclo é gerada */
  renewalLeadDays: number;
  pixDiscountPct: number; cardEnabled: boolean; pixEnabled: boolean;
  affiliateDefaultPct: number; affiliateCookieDays: number;
  productTitle: string;
}
export const DEFAULT_BILLING: BillingSettings = {
  trialDays: 7, graceDays: 3, suspendAfterDays: 10, autoSuspend: true, renewalLeadDays: 3,
  pixDiscountPct: 5, cardEnabled: true, pixEnabled: true, affiliateDefaultPct: 20, affiliateCookieDays: 60, productTitle: 'Recuperafone',
};

export function defaultPlanBilling(planId: string): PlanBilling {
  return { planId, active: true, public: true, features: [], periods: [{ months: 1, discountPct: 0 }, { months: 12, discountPct: 15 }], pixDiscountPct: null, trialDays: null, lastlink: {} };
}

export interface Quote {
  months: number; baseCents: number; periodPct: number; periodDiscountCents: number;
  pixPct: number; pixDiscountCents: number; subtotalCents: number;
  couponDiscountCents: number; couponApplies: boolean; totalCents: number; monthlyCents: number;
}

/** Valor de um ciclo: preço mensal × meses − desconto do período − desconto do Pix − cupom (nunca abaixo de R$ 5). */
export function quote(priceCents: number, cfg: Pick<PlanBilling, 'periods' | 'pixDiscountPct'>, months: number, method: BillingMethod, settings: BillingSettings, coupon?: Coupon | null, cycleIndex = 0): Quote {
  const period = cfg.periods.find((p) => p.months === months);
  const periodPct = clampPct(period?.discountPct ?? 0);
  const base = priceCents * months;
  const periodDiscount = Math.round((base * periodPct) / 100);
  const afterPeriod = base - periodDiscount;
  const pixPct = method === 'pix' ? clampPct(cfg.pixDiscountPct ?? settings.pixDiscountPct) : 0;
  const pixDiscount = Math.round((afterPeriod * pixPct) / 100);
  const subtotal = afterPeriod - pixDiscount;
  const applies = !!coupon && couponAppliesToCycle(coupon, cycleIndex);
  let couponDiscount = 0;
  if (applies && coupon) couponDiscount = coupon.kind === 'percent' ? Math.round((subtotal * clampPct(coupon.value)) / 100) : Math.round(coupon.value);
  couponDiscount = Math.max(0, Math.min(couponDiscount, subtotal - MIN_CHARGE_CENTS));
  const total = Math.max(MIN_CHARGE_CENTS, subtotal - couponDiscount);
  return { months, baseCents: base, periodPct, periodDiscountCents: periodDiscount, pixPct, pixDiscountCents: pixDiscount, subtotalCents: subtotal, couponDiscountCents: couponDiscount, couponApplies: applies, totalCents: total, monthlyCents: Math.round(total / Math.max(1, months)) };
}

/** Valor da oferta na Lastlink (sem cupom): cartão = período; Pix = período + desconto do Pix. */
export function lastlinkAmount(priceCents: number, cfg: Pick<PlanBilling, 'periods' | 'pixDiscountPct'>, months: number, method: BillingMethod, settings: BillingSettings) {
  return quote(priceCents, cfg, months, method, settings, null).subtotalCents;
}

export function couponAppliesToCycle(c: Coupon, cycleIndex: number) {
  if (c.duration === 'forever') return true;
  if (c.duration === 'once') return cycleIndex === 0;
  return cycleIndex < Math.max(1, c.durationCycles ?? 1);
}

/** Por que o cupom não vale aqui (null = vale). */
export function couponProblem(c: Coupon | null, ctx: { planId: string; method: BillingMethod; now: number }): string | null {
  if (!c || !c.active) return 'Cupom inválido ou desativado';
  if (c.validFrom && ctx.now < c.validFrom) return 'Este cupom ainda não está valendo';
  if (c.validUntil && ctx.now > c.validUntil) return 'Este cupom expirou';
  if (c.maxRedemptions != null && c.redemptions >= c.maxRedemptions) return 'Este cupom já atingiu o limite de usos';
  if (c.methods !== 'any' && c.methods !== ctx.method) return c.methods === 'pix' ? 'Este cupom vale só no Pix' : 'Este cupom vale só no cartão';
  if (c.planIds.length && !c.planIds.includes(ctx.planId)) return 'Este cupom não vale para este plano';
  return null;
}

/** Comissão do afiliado sobre um pagamento (null = esse pagamento não gera comissão pela regra do afiliado). */
export function commissionFor(a: Affiliate, paidCents: number, paidCyclesBefore: number): { pct: number; amountCents: number } | null {
  if (!a.active || paidCents <= 0) return null;
  if (a.commissionDuration === 'first' && paidCyclesBefore > 0) return null;
  if (a.commissionDuration === 'months' && paidCyclesBefore >= Math.max(1, a.commissionMonths ?? 1)) return null;
  const pct = clampPct(a.commissionPct);
  return { pct, amountCents: Math.round((paidCents * pct) / 100) };
}

export function clampPct(n: number) { return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0)); }

/** Código de cupom/afiliado: maiúsculas, letras, números, hífen e sublinhado (até 25, limite da Lastlink). */
export function normalizeCode(s: string) { return String(s ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 25); }

/** CPF ou CNPJ válido (dígitos verificadores). Retorna só os dígitos ou null. */
export function validDocument(doc: string | null | undefined): string | null {
  const d = String(doc ?? '').replace(/\D/g, '');
  if (d.length === 11) {
    if (/^(\d)\1{10}$/.test(d)) return null;
    const dv = (len: number) => { let s = 0; for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]) ? d : null;
  }
  if (d.length === 14) {
    if (/^(\d)\1{13}$/.test(d)) return null;
    const dv = (len: number) => { const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < len; i++) s += Number(d[i]) * w[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === Number(d[12]) && dv(13) === Number(d[13]) ? d : null;
  }
  return null;
}

/** Soma meses de calendário (mantém o dia; 31/jan + 1 mês = 28/29 fev). */
export function addMonths(ts: number, months: number) {
  const d = new Date(ts);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}
