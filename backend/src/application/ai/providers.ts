import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { invalid } from '../../domain/errors';
import type { AIProviderConfig } from '../../domain/entities';
import { resolveAI } from '../../domain/aiProvider';

const PROVIDERS = ['env', 'gemini', 'openai_compatible', 'mock'] as const;
const VISION = ['google_vision', 'gemini_vision', 'mock'] as const;
const mask = (l4: string | null) => (l4 ? `****${l4}` : null);

function dto(d: Deps, c: AIProviderConfig | null) {
  const eff = resolveAI(c, d.config.aiDefault);
  return {
    provider: c?.provider ?? 'env', effectiveProvider: eff.provider, effectiveModel: eff.model,
    model: c?.model ?? d.config.aiDefault.model, temperature: c?.temperature ?? 0.4, baseUrl: c?.baseUrl ?? null,
    apiKey: mask(c?.keyLast4 ?? null), hasKey: !!c?.apiKeyEnc,
    /** interruptor "usar minha própria chave" (ligado só vale com chave salva) */
    useOwnKey: !!c?.useOwnKey && !!c?.apiKeyEnc, usingOwnKey: eff.own,
    system: { provider: d.config.aiDefault.provider, model: d.config.aiDefault.model },
    visionProvider: c?.visionProvider ?? 'gemini_vision', visionKey: mask(c?.visionKeyLast4 ?? null),
    available: { providers: PROVIDERS, vision: VISION, models: { gemini: ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-3.1-pro-preview'], openai_compatible: ['gpt-4o-mini', 'llama-3.1-70b', 'qwen2.5-72b'], mock: ['mock-1'] } },
  };
}

/** GET /ai/providers — a chave nunca é retornada, só ****1234. */
export function getAIProviders(d: Deps, actor: Actor) { return dto(d, d.repos.ai.getProvider(tenantOf(actor))); }

/**
 * PUT /ai/providers — chaves cifradas com AES-256-GCM antes de gravar.
 * `useOwnKey` liga/desliga a chave própria; colar uma chave nova liga sozinho e apagar a chave desliga.
 */
export function updateAIProviders(d: Deps, actor: Actor, i: { provider?: string; model?: string; apiKey?: string | null; temperature?: number; baseUrl?: string | null; visionProvider?: string; visionApiKey?: string | null; useOwnKey?: boolean }) {
  const tenantId = tenantOf(actor);
  const cur = d.repos.ai.getProvider(tenantId) ?? { tenantId, provider: 'env', model: d.config.aiDefault.model, apiKeyEnc: null, keyLast4: null, temperature: 0.4, baseUrl: null, visionProvider: 'gemini_vision', visionKeyEnc: null, visionKeyLast4: null, useOwnKey: false } as AIProviderConfig;
  const next = { ...cur };
  if (i.provider !== undefined) { if (!PROVIDERS.includes(i.provider as any)) throw invalid('Provedor inválido'); next.provider = i.provider as any; }
  if (i.model !== undefined) { if (!/^[\w.:/-]{1,80}$/.test(i.model)) throw invalid('Modelo inválido'); next.model = i.model; }
  if (i.temperature !== undefined) { if (typeof i.temperature !== 'number' || i.temperature < 0 || i.temperature > 1.5) throw invalid('Temperatura deve ficar entre 0 e 1,5'); next.temperature = i.temperature; }
  if (i.baseUrl !== undefined) {
    if (i.baseUrl && !/^https:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(i.baseUrl) && !(d.config.env !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(i.baseUrl))) throw invalid('Base URL deve ser https');
    next.baseUrl = i.baseUrl || null;
  }
  if (i.apiKey !== undefined) {
    if (i.apiKey === null || i.apiKey === '') { next.apiKeyEnc = null; next.keyLast4 = null; next.useOwnKey = false; }
    else { if (i.apiKey.length < 8 || i.apiKey.length > 300) throw invalid('Chave de API inválida'); next.apiKeyEnc = d.cipher.encrypt(i.apiKey); next.keyLast4 = i.apiKey.slice(-4); next.useOwnKey = true; }
  }
  if (i.useOwnKey !== undefined) {
    if (i.useOwnKey && !next.apiKeyEnc) throw invalid('Cole a sua chave de API do Google para usar a sua própria chave', { field: 'apiKey' });
    next.useOwnKey = !!i.useOwnKey;
    // chave própria do Google: sem provedor escolhido, usa o Gemini
    if (next.useOwnKey && next.provider === 'env' && i.provider === undefined) next.provider = 'gemini';
  }
  if (i.visionProvider !== undefined) { if (!VISION.includes(i.visionProvider as any)) throw invalid('Provedor de imagem inválido'); next.visionProvider = i.visionProvider; }
  if (i.visionApiKey !== undefined) {
    if (!i.visionApiKey) { next.visionKeyEnc = null; next.visionKeyLast4 = null; }
    else { if (i.visionApiKey.length < 8) throw invalid('Chave inválida'); next.visionKeyEnc = d.cipher.encrypt(i.visionApiKey); next.visionKeyLast4 = i.visionApiKey.slice(-4); }
  }
  d.repos.ai.saveProvider(next);
  audit(d, actor, 'ai.provider.update', tenantId, { provider: next.provider, model: next.model, keyChanged: i.apiKey !== undefined, useOwnKey: !!next.useOwnKey });
  return dto(d, next);
}
