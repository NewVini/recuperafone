import { randomBytes } from 'node:crypto';
import type { Deps } from '../shared';
import type { LastlinkApi } from '../../ports';
import { DEFAULT_BILLING, defaultPlanBilling, type BillingSettings, type PlanBilling, type SubBilling } from '../../domain/billing';
import { DomainError } from '../../domain/errors';

/** Ajustes do SaaS (painel admin → Cobrança). */
export function billingSettings(d: Deps): BillingSettings { return { ...DEFAULT_BILLING, ...(d.repos.billing.setting<Partial<BillingSettings>>('billing') ?? {}) }; }
export function saveBillingSettings(d: Deps, patch: Partial<BillingSettings>) { const s = { ...billingSettings(d), ...patch }; d.repos.billing.saveSetting('billing', s, d.clock.now()); return s; }

/** Estado da integração com a Lastlink (ids do catálogo, webhook, credenciais cifradas quando salvas pelo painel). */
export interface LastlinkState {
  clientIdEnc?: string | null; clientSecretEnc?: string | null; clientIdHint?: string | null;
  productId?: string | null; productImageSynced?: boolean | null; walletId?: string | null; pixOfferId?: string | null;
  webhookId?: string | null; webhookSecretEnc?: string | null; webhookUrl?: string | null;
  /** segredo da URL do webhook do painel da Lastlink (cartão), que não tem assinatura */
  platformToken?: string | null;
  lastSyncAt?: number | null; lastSyncReport?: string[] | null; lastError?: string | null; lastTestAt?: number | null; lastTestOk?: boolean | null;
}
export function lastlinkState(d: Deps): LastlinkState { return d.repos.billing.setting<LastlinkState>('lastlink') ?? {}; }
export function saveLastlinkState(d: Deps, patch: Partial<LastlinkState>) { const s = { ...lastlinkState(d), ...patch }; d.repos.billing.saveSetting('lastlink', s, d.clock.now()); return s; }

/** Credenciais: variável de ambiente tem prioridade; senão, as salvas (cifradas) no painel admin. */
export function lastlinkCreds(d: Deps): { clientId: string; clientSecret: string; source: 'env' | 'painel' } | null {
  const env = d.config.lastlink;
  if (env?.clientId && env.clientSecret) return { clientId: env.clientId, clientSecret: env.clientSecret, source: 'env' };
  const s = lastlinkState(d);
  if (s.clientIdEnc && s.clientSecretEnc) {
    try { return { clientId: d.cipher.decrypt(s.clientIdEnc), clientSecret: d.cipher.decrypt(s.clientSecretEnc), source: 'painel' }; } catch { return null; }
  }
  return null;
}

const clients = new WeakMap<Deps, { key: string; api: LastlinkApi }>();
/** Cliente da Lastlink (um por credencial, com o token em cache); null se não configurada. */
export function lastlinkApi(d: Deps): LastlinkApi | null {
  const c = lastlinkCreds(d);
  if (!c || !d.lastlinkFactory) return null;
  const key = `${c.clientId}:${c.clientSecret.length}:${c.clientSecret.slice(-6)}`;
  const hit = clients.get(d);
  if (hit && hit.key === key) return hit.api;
  const api = d.lastlinkFactory({ clientId: c.clientId, clientSecret: c.clientSecret });
  clients.set(d, { key, api });
  return api;
}
export function requireLastlink(d: Deps): LastlinkApi {
  const api = lastlinkApi(d);
  if (!api) throw new DomainError('CONFLICT', 'A Lastlink ainda não está configurada (painel admin → Cobrança)');
  return api;
}

export function platformToken(d: Deps) {
  const s = lastlinkState(d);
  if (s.platformToken) return s.platformToken;
  const t = randomBytes(18).toString('base64url');
  saveLastlinkState(d, { platformToken: t });
  return t;
}
export const appUrl = (d: Deps) => (d.config.appUrl || d.config.publicUrl).replace(/\/+$/, '');

/** Plano + configuração de cobrança (padrão se o admin ainda não configurou). */
export function planWithConfig(d: Deps, planId: string) {
  const plan = d.repos.plans.get(planId);
  if (!plan) return null;
  return { plan, cfg: d.repos.billing.planConfig(planId) ?? defaultPlanBilling(planId) as PlanBilling };
}

/** Dados de cobrança da assinatura da loja (sem registro = "manual", gerida pelo admin). */
export function subBillingOf(d: Deps, tenantId: string): SubBilling {
  return d.repos.billing.sub(tenantId) ?? { tenantId, periodMonths: 1, method: 'manual', providerRef: null, couponId: null, couponCyclesUsed: 0, cancelAtPeriodEnd: false, trialEndsAt: null, canceledAt: null, buyerName: null, buyerEmail: null, buyerDocument: null, cardBrand: null, affiliateId: null, referredAt: null, suspendedByBilling: false, lifetimeAt: null, lifetimeNote: null, customPriceCents: null, updatedAt: d.clock.now() };
}
export function saveSubBilling(d: Deps, s: SubBilling) { d.repos.billing.saveSub({ ...s, updatedAt: d.clock.now() }); }
