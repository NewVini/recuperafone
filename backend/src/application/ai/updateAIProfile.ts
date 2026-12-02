import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { mergeAIProfile, validateAIProfile, defaultAIProfile, type AIProfile } from '../../domain/aiProfile';
import { loadProfile } from './replyEngine';

/** PUT /ai/profile — mescla parcial e valida. */
export function updateAIProfile(d: Deps, actor: Actor, patch: Partial<AIProfile>) {
  const tenantId = tenantOf(actor);
  const next = mergeAIProfile(loadProfile(d, tenantId), patch);
  // normaliza listas
  next.alwaysDo = (next.alwaysDo ?? []).map(String).map((s) => s.slice(0, 200)).filter(Boolean).slice(0, 30);
  next.neverDo = (next.neverDo ?? []).map(String).map((s) => s.slice(0, 200)).filter(Boolean).slice(0, 30);
  next.forbiddenTopics = (next.forbiddenTopics ?? []).map(String).map((s) => s.slice(0, 60)).filter(Boolean).slice(0, 30);
  next.examples = (next.examples ?? []).filter((e) => e && e.q && e.a).map((e) => ({ q: String(e.q).slice(0, 500), a: String(e.a).slice(0, 1000) }));
  validateAIProfile(next);
  d.repos.ai.saveProfile(tenantId, next, d.clock.now());
  audit(d, actor, 'ai.profile.update', tenantId, { fields: Object.keys(patch ?? {}) });
  return next;
}

/** POST /ai/profile/reset — volta a IA para o padrão (vendedora de loja de celular). Provedor e chave não mudam. */
export function resetAIProfile(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const next = defaultAIProfile(d.repos.tenants.get(tenantId)?.name ?? 'sua loja');
  d.repos.ai.saveProfile(tenantId, next, d.clock.now());
  audit(d, actor, 'ai.profile.reset', tenantId, {});
  return next;
}
