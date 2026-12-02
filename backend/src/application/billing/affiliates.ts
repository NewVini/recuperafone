import type { Deps } from '../shared';
import { audit } from '../shared';
import { normalizeCode } from '../../domain/billing';
import { billingSettings, planWithConfig, saveSubBilling, subBillingOf } from './config';

/**
 * Link de afiliado: GET /r/<código> conta o clique, guarda a indicação (cookie rf_ref, pelo prazo configurado) e leva
 * ao cadastro com ?ref=<código>. Só o admin cria afiliados; o link é o único jeito de indicar.
 */
export function affiliateRedirect(d: Deps, rawCode: string) {
  const code = normalizeCode(rawCode).toLowerCase();
  const a = code ? d.repos.billing.affiliateByCode(code) : null;
  if (!a || !a.active) return { location: '/app#/cadastro', cookie: null };
  d.repos.billing.bumpClicks(a.id);
  const days = billingSettings(d).affiliateCookieDays;
  return { location: `/app#/cadastro?ref=${encodeURIComponent(a.code)}`, cookie: `rf_ref=${encodeURIComponent(a.code)}; Max-Age=${days * 86_400}; Path=/; SameSite=Lax` };
}

/** Cadastro de loja: teste grátis do plano e a indicação do afiliado (se veio pelo link). */
export function startTenantBilling(d: Deps, tenantId: string, planId: string, refCode: string | null | undefined, ownerEmail: string) {
  const now = d.clock.now();
  const s = billingSettings(d);
  const trialDays = planWithConfig(d, planId)?.cfg.trialDays ?? s.trialDays;
  const code = refCode ? normalizeCode(refCode).toLowerCase() : '';
  const a = code ? d.repos.billing.affiliateByCode(code) : null;
  const sub = d.repos.subscriptions.get(tenantId);
  if (sub && trialDays > 0) d.repos.subscriptions.upsert({ ...sub, status: 'trialing', periodStart: now, periodEnd: now + trialDays * 86_400_000 });
  saveSubBilling(d, { ...subBillingOf(d, tenantId), method: 'manual', trialEndsAt: trialDays > 0 ? now + trialDays * 86_400_000 : null, buyerEmail: ownerEmail, affiliateId: a?.active ? a.id : null, referredAt: a?.active ? now : null });
  if (a?.active) audit(d, null, 'billing.referral', tenantId, { affiliate: a.code }, tenantId);
}
