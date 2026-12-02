import type { DatabaseSync as DB } from 'node:sqlite';
import type * as P from '../../../../ports';
import type * as B from '../../../../domain/billing';

const j = (s: string | null | undefined, fb: any) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
const b = (v: any) => !!v;

const planRow = (r: any): B.PlanBilling => ({ planId: r.plan_id, active: b(r.active), public: b(r.public), features: j(r.features_json, []), periods: j(r.periods_json, [{ months: 1, discountPct: 0 }]), pixDiscountPct: r.pix_discount_pct ?? null, trialDays: r.trial_days ?? null, lastlink: j(r.lastlink_json, {}) });
const subRow = (r: any): B.SubBilling => ({ tenantId: r.tenant_id, periodMonths: r.period_months, method: r.method, providerRef: r.provider_ref ?? null, couponId: r.coupon_id ?? null, couponCyclesUsed: r.coupon_cycles_used, cancelAtPeriodEnd: b(r.cancel_at_period_end), trialEndsAt: r.trial_ends_at ?? null, canceledAt: r.canceled_at ?? null, buyerName: r.buyer_name ?? null, buyerEmail: r.buyer_email ?? null, buyerDocument: r.buyer_document ?? null, cardBrand: r.card_brand ?? null, affiliateId: r.affiliate_id ?? null, referredAt: r.referred_at ?? null, suspendedByBilling: b(r.suspended_by_billing), lifetimeAt: r.lifetime_at ?? null, lifetimeNote: r.lifetime_note ?? null, customPriceCents: r.custom_price_cents ?? null, updatedAt: r.updated_at });
const invRow = (r: any): B.InvBilling => ({ invoiceId: r.invoice_id, tenantId: r.tenant_id, planId: r.plan_id, method: r.method, couponId: r.coupon_id ?? null, providerPaymentId: r.provider_payment_id ?? null, chargeId: r.charge_id ?? null, chargeStatus: r.charge_status ?? null, pixEmv: r.pix_emv ?? null, pixQrUrl: r.pix_qr_url ?? null, pixExpiresAt: r.pix_expires_at ?? null, periodMonths: r.period_months, baseCents: r.base_cents, discountCents: r.discount_cents, couponCode: r.coupon_code ?? null, refundedAt: r.refunded_at ?? null, voidedAt: r.voided_at ?? null, lastCheckAt: r.last_check_at ?? null });
const couponRow = (r: any): B.Coupon => ({ id: r.id, code: r.code, kind: r.kind, value: r.value, duration: r.duration, durationCycles: r.duration_cycles ?? null, methods: r.methods, planIds: j(r.plan_ids_json, []), validFrom: r.valid_from ?? null, validUntil: r.valid_until ?? null, maxRedemptions: r.max_redemptions ?? null, redemptions: r.redemptions, active: b(r.active), note: r.note, lastlink: j(r.lastlink_json, {}), createdAt: r.created_at });
const affRow = (r: any): B.Affiliate => ({ id: r.id, code: r.code, name: r.name, email: r.email ?? null, phone: r.phone ?? null, document: r.document ?? null, pixKey: r.pix_key ?? null, commissionPct: r.commission_pct, commissionDuration: r.commission_duration, commissionMonths: r.commission_months ?? null, active: b(r.active), clicks: r.clicks, note: r.note, createdAt: r.created_at });
const comRow = (r: any): B.Commission => ({ id: r.id, affiliateId: r.affiliate_id, tenantId: r.tenant_id, invoiceId: r.invoice_id, baseCents: r.base_cents, pct: r.pct, amountCents: r.amount_cents, status: r.status, createdAt: r.created_at, paidAt: r.paid_at ?? null, note: r.note ?? null });
const sesRow = (r: any): B.CheckoutSession => ({ id: r.id, tenantId: r.tenant_id, planId: r.plan_id, periodMonths: r.period_months, method: r.method, couponId: r.coupon_id ?? null, createdAt: r.created_at, completedAt: r.completed_at ?? null });

/** Cobrança do SaaS: configuração de planos, assinaturas, faturas na Lastlink, cupons, afiliados, comissões, ajustes. */
export class SqliteBillingRepository implements P.BillingRepository {
  constructor(private db: DB) {}
  planConfig(planId: string) { const r = this.db.prepare('SELECT * FROM plan_billing WHERE plan_id = ?').get(planId); return r ? planRow(r) : null; }
  planConfigs() { return (this.db.prepare('SELECT * FROM plan_billing').all() as any[]).map(planRow); }
  savePlanConfig(c: B.PlanBilling) {
    this.db.prepare('INSERT INTO plan_billing (plan_id,active,public,features_json,periods_json,pix_discount_pct,trial_days,lastlink_json) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(plan_id) DO UPDATE SET active=excluded.active, public=excluded.public, features_json=excluded.features_json, periods_json=excluded.periods_json, pix_discount_pct=excluded.pix_discount_pct, trial_days=excluded.trial_days, lastlink_json=excluded.lastlink_json')
      .run(c.planId, c.active ? 1 : 0, c.public ? 1 : 0, JSON.stringify(c.features), JSON.stringify(c.periods), c.pixDiscountPct, c.trialDays, JSON.stringify(c.lastlink ?? {}));
  }

  sub(tenantId: string) { const r = this.db.prepare('SELECT * FROM subscription_billing WHERE tenant_id = ?').get(tenantId); return r ? subRow(r) : null; }
  subs() { return (this.db.prepare('SELECT * FROM subscription_billing').all() as any[]).map(subRow); }
  subByProviderRef(ref: string) { const r = this.db.prepare('SELECT * FROM subscription_billing WHERE provider_ref = ?').get(ref); return r ? subRow(r) : null; }
  saveSub(s: B.SubBilling) {
    this.db.prepare(`INSERT INTO subscription_billing (tenant_id,period_months,method,provider_ref,coupon_id,coupon_cycles_used,cancel_at_period_end,trial_ends_at,canceled_at,buyer_name,buyer_email,buyer_document,card_brand,affiliate_id,referred_at,suspended_by_billing,lifetime_at,lifetime_note,custom_price_cents,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET period_months=excluded.period_months, method=excluded.method, provider_ref=excluded.provider_ref, coupon_id=excluded.coupon_id, coupon_cycles_used=excluded.coupon_cycles_used, cancel_at_period_end=excluded.cancel_at_period_end, trial_ends_at=excluded.trial_ends_at, canceled_at=excluded.canceled_at, buyer_name=excluded.buyer_name, buyer_email=excluded.buyer_email, buyer_document=excluded.buyer_document, card_brand=excluded.card_brand, affiliate_id=excluded.affiliate_id, referred_at=excluded.referred_at, suspended_by_billing=excluded.suspended_by_billing, lifetime_at=excluded.lifetime_at, lifetime_note=excluded.lifetime_note, custom_price_cents=excluded.custom_price_cents, updated_at=excluded.updated_at`)
      .run(s.tenantId, s.periodMonths, s.method, s.providerRef, s.couponId, s.couponCyclesUsed, s.cancelAtPeriodEnd ? 1 : 0, s.trialEndsAt, s.canceledAt, s.buyerName, s.buyerEmail, s.buyerDocument, s.cardBrand, s.affiliateId, s.referredAt, s.suspendedByBilling ? 1 : 0, s.lifetimeAt ?? null, s.lifetimeNote ?? null, s.customPriceCents ?? null, s.updatedAt);
  }

  inv(invoiceId: string) { const r = this.db.prepare('SELECT * FROM invoice_billing WHERE invoice_id = ?').get(invoiceId); return r ? invRow(r) : null; }
  invByCharge(chargeId: string) { const r = this.db.prepare('SELECT * FROM invoice_billing WHERE charge_id = ?').get(chargeId); return r ? invRow(r) : null; }
  invsByTenant(tenantId: string) { return (this.db.prepare('SELECT * FROM invoice_billing WHERE tenant_id = ?').all(tenantId) as any[]).map(invRow); }
  pendingCharges() { return (this.db.prepare("SELECT ib.* FROM invoice_billing ib JOIN invoices i ON i.id = ib.invoice_id WHERE ib.charge_id IS NOT NULL AND ib.voided_at IS NULL AND i.status != 'paid' AND (ib.charge_status IS NULL OR ib.charge_status = 'PENDING')").all() as any[]).map(invRow); }
  saveInv(i: B.InvBilling) {
    this.db.prepare(`INSERT INTO invoice_billing (invoice_id,tenant_id,plan_id,method,coupon_id,provider_payment_id,charge_id,charge_status,pix_emv,pix_qr_url,pix_expires_at,period_months,base_cents,discount_cents,coupon_code,refunded_at,voided_at,last_check_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(invoice_id) DO UPDATE SET plan_id=excluded.plan_id, method=excluded.method, coupon_id=excluded.coupon_id, provider_payment_id=excluded.provider_payment_id, charge_id=excluded.charge_id, charge_status=excluded.charge_status, pix_emv=excluded.pix_emv, pix_qr_url=excluded.pix_qr_url, pix_expires_at=excluded.pix_expires_at, period_months=excluded.period_months, base_cents=excluded.base_cents, discount_cents=excluded.discount_cents, coupon_code=excluded.coupon_code, refunded_at=excluded.refunded_at, voided_at=excluded.voided_at, last_check_at=excluded.last_check_at`)
      .run(i.invoiceId, i.tenantId, i.planId, i.method, i.couponId, i.providerPaymentId, i.chargeId, i.chargeStatus, i.pixEmv, i.pixQrUrl, i.pixExpiresAt, i.periodMonths, i.baseCents, i.discountCents, i.couponCode, i.refundedAt, i.voidedAt, i.lastCheckAt);
  }

  coupons() { return (this.db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all() as any[]).map(couponRow); }
  coupon(id: string) { const r = this.db.prepare('SELECT * FROM coupons WHERE id = ?').get(id); return r ? couponRow(r) : null; }
  couponByCode(code: string) { const r = this.db.prepare('SELECT * FROM coupons WHERE code = ?').get(code); return r ? couponRow(r) : null; }
  saveCoupon(c: B.Coupon) {
    this.db.prepare(`INSERT INTO coupons (id,code,kind,value,duration,duration_cycles,methods,plan_ids_json,valid_from,valid_until,max_redemptions,redemptions,active,note,lastlink_json,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET code=excluded.code, kind=excluded.kind, value=excluded.value, duration=excluded.duration, duration_cycles=excluded.duration_cycles, methods=excluded.methods, plan_ids_json=excluded.plan_ids_json, valid_from=excluded.valid_from, valid_until=excluded.valid_until, max_redemptions=excluded.max_redemptions, redemptions=excluded.redemptions, active=excluded.active, note=excluded.note, lastlink_json=excluded.lastlink_json`)
      .run(c.id, c.code, c.kind, c.value, c.duration, c.durationCycles, c.methods, JSON.stringify(c.planIds), c.validFrom, c.validUntil, c.maxRedemptions, c.redemptions, c.active ? 1 : 0, c.note, JSON.stringify(c.lastlink ?? {}), c.createdAt);
  }
  bumpRedemption(id: string) { this.db.prepare('UPDATE coupons SET redemptions = redemptions + 1 WHERE id = ?').run(id); }

  affiliates() { return (this.db.prepare('SELECT * FROM affiliates ORDER BY created_at DESC').all() as any[]).map(affRow); }
  affiliate(id: string) { const r = this.db.prepare('SELECT * FROM affiliates WHERE id = ?').get(id); return r ? affRow(r) : null; }
  affiliateByCode(code: string) { const r = this.db.prepare('SELECT * FROM affiliates WHERE code = ?').get(code); return r ? affRow(r) : null; }
  saveAffiliate(a: B.Affiliate) {
    this.db.prepare(`INSERT INTO affiliates (id,code,name,email,phone,document,pix_key,commission_pct,commission_duration,commission_months,active,clicks,note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET code=excluded.code, name=excluded.name, email=excluded.email, phone=excluded.phone, document=excluded.document, pix_key=excluded.pix_key, commission_pct=excluded.commission_pct, commission_duration=excluded.commission_duration, commission_months=excluded.commission_months, active=excluded.active, note=excluded.note`)
      .run(a.id, a.code, a.name, a.email, a.phone, a.document, a.pixKey, a.commissionPct, a.commissionDuration, a.commissionMonths, a.active ? 1 : 0, a.clicks, a.note, a.createdAt);
  }
  bumpClicks(id: string) { this.db.prepare('UPDATE affiliates SET clicks = clicks + 1 WHERE id = ?').run(id); }

  commissions(f: { affiliateId?: string; status?: string; tenantId?: string } = {}) {
    const w: string[] = []; const a: any[] = [];
    if (f.affiliateId) { w.push('affiliate_id = ?'); a.push(f.affiliateId); }
    if (f.status) { w.push('status = ?'); a.push(f.status); }
    if (f.tenantId) { w.push('tenant_id = ?'); a.push(f.tenantId); }
    return (this.db.prepare(`SELECT * FROM commissions ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY created_at DESC`).all(...a) as any[]).map(comRow);
  }
  commissionByInvoice(invoiceId: string) { const r = this.db.prepare('SELECT * FROM commissions WHERE invoice_id = ?').get(invoiceId); return r ? comRow(r) : null; }
  saveCommission(c: B.Commission) {
    this.db.prepare('INSERT INTO commissions (id,affiliate_id,tenant_id,invoice_id,base_cents,pct,amount_cents,status,created_at,paid_at,note) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status, paid_at=excluded.paid_at, note=excluded.note')
      .run(c.id, c.affiliateId, c.tenantId, c.invoiceId, c.baseCents, c.pct, c.amountCents, c.status, c.createdAt, c.paidAt, c.note);
  }

  setting<T>(key: string): T | null { const r: any = this.db.prepare('SELECT value_json FROM app_settings WHERE key = ?').get(key); return r ? j(r.value_json, null) : null; }
  saveSetting(key: string, value: unknown, at: number) { this.db.prepare('INSERT INTO app_settings (key,value_json,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at').run(key, JSON.stringify(value), at); }

  eventSeen(id: string) { return !!this.db.prepare('SELECT 1 FROM billing_events WHERE id = ?').get(id); }
  saveEvent(e: { id: string; source: string; type: string; tenantId: string | null; result: string; payload: unknown; at: number }) {
    this.db.prepare('INSERT OR IGNORE INTO billing_events (id,source,type,tenant_id,result,payload_json,received_at) VALUES (?,?,?,?,?,?,?)').run(e.id, e.source, e.type, e.tenantId, e.result, JSON.stringify(e.payload).slice(0, 20_000), e.at);
  }
  events(limit: number) { return (this.db.prepare('SELECT id, source, type, tenant_id, result, received_at FROM billing_events ORDER BY received_at DESC LIMIT ?').all(limit) as any[]).map((r) => ({ id: r.id, source: r.source, type: r.type, tenantId: r.tenant_id, result: r.result, at: r.received_at })); }

  session(id: string) { const r = this.db.prepare('SELECT * FROM checkout_sessions WHERE id = ?').get(id); return r ? sesRow(r) : null; }
  lastSession(tenantId: string) { const r = this.db.prepare('SELECT * FROM checkout_sessions WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 1').get(tenantId); return r ? sesRow(r) : null; }
  saveSession(s: B.CheckoutSession) { this.db.prepare('INSERT INTO checkout_sessions (id,tenant_id,plan_id,period_months,method,coupon_id,created_at,completed_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET completed_at=excluded.completed_at').run(s.id, s.tenantId, s.planId, s.periodMonths, s.method, s.couponId, s.createdAt, s.completedAt); }
}
