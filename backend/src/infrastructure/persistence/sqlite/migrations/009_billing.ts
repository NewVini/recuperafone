/**
 * 009: cobrança do SaaS integrada à Lastlink (cartão no checkout dela; Pix pela API com desconto), planos dinâmicos,
 * períodos, cupons e programa de afiliados. Tabelas novas ligadas às existentes (planos, assinaturas, faturas), sem
 * mudar o que já funciona: assinatura sem registro aqui é "manual" (gerida pelo admin) e o motor de cobrança não mexe.
 */
export const up = `
CREATE TABLE plan_billing (
  plan_id TEXT PRIMARY KEY REFERENCES plans(id) ON DELETE CASCADE, active INTEGER NOT NULL DEFAULT 1, public INTEGER NOT NULL DEFAULT 1,
  features_json TEXT NOT NULL DEFAULT '[]', periods_json TEXT NOT NULL, pix_discount_pct REAL, trial_days INTEGER, lastlink_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE subscription_billing (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, period_months INTEGER NOT NULL DEFAULT 1,
  method TEXT NOT NULL DEFAULT 'manual' CHECK (method IN ('card','pix','manual')), provider_ref TEXT, coupon_id TEXT, coupon_cycles_used INTEGER NOT NULL DEFAULT 0,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0, trial_ends_at INTEGER, canceled_at INTEGER, buyer_name TEXT, buyer_email TEXT, buyer_document TEXT, card_brand TEXT,
  affiliate_id TEXT, referred_at INTEGER, suspended_by_billing INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
CREATE INDEX subscription_billing_provider ON subscription_billing(provider_ref);
CREATE INDEX subscription_billing_affiliate ON subscription_billing(affiliate_id);
CREATE TABLE invoice_billing (
  invoice_id TEXT PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE, tenant_id TEXT NOT NULL, plan_id TEXT NOT NULL, method TEXT NOT NULL, coupon_id TEXT, provider_payment_id TEXT, charge_id TEXT, charge_status TEXT,
  pix_emv TEXT, pix_qr_url TEXT, pix_expires_at INTEGER, period_months INTEGER NOT NULL DEFAULT 1, base_cents INTEGER NOT NULL DEFAULT 0, discount_cents INTEGER NOT NULL DEFAULT 0,
  coupon_code TEXT, refunded_at INTEGER, voided_at INTEGER, last_check_at INTEGER
);
CREATE UNIQUE INDEX invoice_billing_charge ON invoice_billing(charge_id) WHERE charge_id IS NOT NULL;
CREATE TABLE coupons (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK (kind IN ('percent','fixed')), value REAL NOT NULL,
  duration TEXT NOT NULL CHECK (duration IN ('once','repeating','forever')), duration_cycles INTEGER, methods TEXT NOT NULL DEFAULT 'any' CHECK (methods IN ('any','card','pix')),
  plan_ids_json TEXT NOT NULL DEFAULT '[]', valid_from INTEGER, valid_until INTEGER, max_redemptions INTEGER, redemptions INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', lastlink_json TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL
);
CREATE TABLE affiliates (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, email TEXT, phone TEXT, document TEXT, pix_key TEXT,
  commission_pct REAL NOT NULL, commission_duration TEXT NOT NULL DEFAULT 'forever' CHECK (commission_duration IN ('first','months','forever')), commission_months INTEGER,
  active INTEGER NOT NULL DEFAULT 1, clicks INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE TABLE commissions (
  id TEXT PRIMARY KEY, affiliate_id TEXT NOT NULL REFERENCES affiliates(id), tenant_id TEXT NOT NULL, invoice_id TEXT NOT NULL,
  base_cents INTEGER NOT NULL, pct REAL NOT NULL, amount_cents INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','paid','canceled')),
  created_at INTEGER NOT NULL, paid_at INTEGER, note TEXT, UNIQUE (invoice_id, affiliate_id)
);
CREATE INDEX commissions_affiliate ON commissions(affiliate_id, status);
CREATE TABLE app_settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE billing_events (id TEXT PRIMARY KEY, source TEXT NOT NULL, type TEXT NOT NULL, tenant_id TEXT, result TEXT, payload_json TEXT NOT NULL, received_at INTEGER NOT NULL);
CREATE INDEX billing_events_time ON billing_events(received_at);
CREATE TABLE checkout_sessions (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, plan_id TEXT NOT NULL, period_months INTEGER NOT NULL, method TEXT NOT NULL, coupon_id TEXT, created_at INTEGER NOT NULL, completed_at INTEGER
);
`;
