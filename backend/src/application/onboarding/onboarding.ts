import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { invalid } from '../../domain/errors';
import { recommendPlan } from '../../domain/plans';
import type { OnboardingState } from '../../domain/entities';

const STEPS: OnboardingState['step'][] = ['plano', 'chip', 'ia', 'estoque', 'pronto', 'done'];

/** GET /onboarding */
export function getOnboarding(d: Deps, actor: Actor) {
  const t = requireFound(d.repos.tenants.get(tenantOf(actor)), 'Loja');
  const plans = d.repos.plans.list().filter((p) => p.leadCap != null);
  const rec = recommendPlan(t.onboarding.estimatedLeads, plans);
  const products = d.repos.products.all(t.id).length;
  const inst = d.repos.instances.getByTenant(t.id);
  return { ...t.onboarding, recommendedPlanId: rec.id, plans, productsCount: products, chipStatus: inst?.status ?? 'disconnected', storeName: t.name };
}

/** PUT /onboarding — avança etapa, guarda plano escolhido e leads estimados. */
export function updateOnboarding(d: Deps, actor: Actor, patch: { step?: string; estimatedLeads?: number; planId?: string; completed?: boolean }) {
  const t = requireFound(d.repos.tenants.get(tenantOf(actor)), 'Loja');
  const o = { ...t.onboarding };
  if (patch.step != null) { if (!STEPS.includes(patch.step as any)) throw invalid('Etapa inválida'); o.step = patch.step as any; }
  if (patch.estimatedLeads != null) { if (patch.estimatedLeads < 0 || patch.estimatedLeads > 100000) throw invalid('Leads estimados inválidos'); o.estimatedLeads = Math.round(patch.estimatedLeads); }
  if (patch.planId != null) {
    const plan = requireFound(d.repos.plans.get(patch.planId), 'Plano');
    o.planId = plan.id;
    const sub = d.repos.subscriptions.get(t.id);
    if (sub && plan.leadCap != null) d.repos.subscriptions.upsert({ ...sub, planId: plan.id });
  }
  if (patch.completed) { o.completed = true; o.step = 'done'; audit(d, actor, 'onboarding.completed', t.id); }
  d.repos.tenants.update({ ...t, onboarding: o });
  return getOnboarding(d, actor);
}
