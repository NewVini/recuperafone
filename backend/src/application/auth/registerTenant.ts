import { randomBytes } from 'node:crypto';
import { startTenantBilling } from '../billing/affiliates';
import type { Deps } from '../shared';
import { audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { normalizeE164 } from '../../domain/phone';
import { defaultAIProfile } from '../../domain/aiProfile';
import { passwordPolicyError } from '../../domain/password';
import { issueSession } from './session';
import { defaultTenantSettings } from '../defaults';
import { installDefaultFlow } from '../queues/flow';
import { installDefaultAudios } from '../media/media';

export interface RegisterInput { storeName: string; ownerName: string; email: string; phone: string; password: string; segment?: string; city?: string; acceptTerms: boolean;
  /** código do afiliado que indicou (link /r/<código>) */
  ref?: string | null }

/** Cria loja + dona + assinatura + perfil de IA + filas padrão, numa transação. */
export async function registerTenant(d: Deps, i: RegisterInput, ip?: string | null) {
  if (!i.acceptTerms) throw invalid('É preciso aceitar os termos de uso');
  const pwErr = passwordPolicyError(i.password);
  if (pwErr) throw invalid(pwErr, { field: 'password' });
  const phone = normalizeE164(i.phone);
  if (!phone) throw invalid('Telefone inválido', { field: 'phone' });
  const email = i.email.trim().toLowerCase();
  if (d.repos.users.getByEmail(email)) throw new DomainError('CONFLICT', 'Já existe uma conta com este e-mail');
  const passwordHash = await d.hasher.hash(i.password);
  const now = d.clock.now();
  const tenantId = d.ids.next('t');
  const userId = d.ids.next('u');
  const user = d.uow.transaction(() => {
    d.repos.tenants.insert({ id: tenantId, name: i.storeName.trim(), city: i.city ?? '', cnpj: null, tenantKey: randomBytes(12).toString('hex'), status: 'active', createdAt: now, lastActivityAt: now, settings: defaultTenantSettings(), onboarding: { step: 'plano', estimatedLeads: 800, planId: null, completed: false }, adminNote: '' });
    const u = { id: userId, tenantId, name: i.ownerName.trim(), email, phone, role: 'owner' as const, passwordHash, prefs: { theme: 'escuro' as const, notifications: { venda: true, chip: true, limite: false, resumo: false } }, failedLogins: 0, lockedUntil: null, createdAt: now, title: 'Dona da loja' };
    d.repos.users.insert(u);
    d.repos.subscriptions.upsert({ tenantId, planId: 'cresc', overagePolicy: 'charge_extra', periodStart: now, periodEnd: now + 30 * 86_400_000, status: 'active', paymentMethod: 'Pix', cardLast4: null });
    d.repos.ai.saveProfile(tenantId, defaultAIProfile(i.storeName.trim()), now);
    d.repos.ai.saveProvider({ tenantId, provider: 'env', model: d.config.aiDefault.model, apiKeyEnc: null, keyLast4: null, temperature: 0.4, baseUrl: null, visionProvider: 'gemini_vision', visionKeyEnc: null, visionKeyLast4: null });
    installDefaultFlow(d, tenantId); // atendimento + recuperação de venda já funcionando
    installDefaultAudios(d, tenantId); // áudios de vendedora por categoria (a loja troca pelos dela)
    startTenantBilling(d, tenantId, 'cresc', i.ref, email); // teste grátis + afiliado que indicou
    audit(d, { userId, tenantId, role: 'owner', name: i.ownerName, ip }, 'tenant.created', tenantId, { segment: i.segment ?? null });
    return u;
  });
  return issueSession(d, user);
}
