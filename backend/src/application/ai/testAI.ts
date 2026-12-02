import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import { invalid } from '../../domain/errors';
import { generateReply } from './replyEngine';
import { mergeAIProfile, validateAIProfile, firstReplyPreview, type AIProfile } from '../../domain/aiProfile';
import { importProductsCsv } from '../../domain/csv';

/** POST /ai/test — sandbox: mensagem → resposta + fontes usadas (não envia nada pelo WhatsApp). */
export async function testAI(d: Deps, actor: Actor, message: string, draft?: Partial<AIProfile>) {
  const tenantId = tenantOf(actor);
  const text = String(message ?? '').trim();
  if (!text || text.length > 2000) throw invalid('Mensagem de teste vazia ou longa demais');
  const base = d.repos.ai.getProfile(tenantId);
  const profile = draft && base ? mergeAIProfile(base, draft) : base ?? undefined;
  if (profile) validateAIProfile(profile);
  const r = await generateReply(d, tenantId, { history: [], userText: text, customer: null, profile });
  return { reply: r.text, sources: r.sources, sourcesSummary: r.sourcesSummary, transfer: r.transfer, blocked: r.blocked, violations: r.violations, injection: r.injection, provider: r.provider };
}

/** POST /ai/preview — prévia determinística do tom (onboarding), com o primeiro produto do catálogo ou da planilha em rascunho. */
export function previewAI(d: Deps, actor: Actor, draft: { assistantName?: string; tone?: AIProfile['tone'] }) {
  const tenantId = tenantOf(actor);
  const t = d.repos.tenants.get(tenantId);
  const base = d.repos.ai.getProfile(tenantId);
  let model: string | null = d.repos.products.all(tenantId)[0]?.model ?? null;
  if (!model) { const dr = d.repos.products.getDraft(tenantId); if (dr) { try { model = importProductsCsv(dr.csv).items[0]?.model ?? null; } catch { model = null; } } }
  const tone = draft.tone ?? base?.tone ?? 'amigavel';
  return { text: firstReplyPreview({ assistantName: draft.assistantName ?? base?.assistantName ?? 'Rê', tone }, t?.name ?? 'sua loja', model) };
}
