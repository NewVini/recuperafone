import type { LLMProvider, LLMProviderFactory, Repositories, SecretCipher } from '../../ports';
import { GeminiProvider } from './GeminiProvider';
import { OpenAICompatibleProvider } from './OpenAICompatibleProvider';
import { MockProvider } from './MockProvider';
import { resolveAI } from '../../domain/aiProvider';
import { GlobalAILimiter, RateLimitedProvider, intervalFromRpm, type AILimiter } from './RateLimitedProvider';

/**
 * Factory (Strategy) de provedores de IA. A escolha vem de AI_PROVIDER e pode ser sobrescrita por loja.
 * Para plugar um provedor novo: crie um arquivo que implemente LLMProvider e adicione uma entrada em BUILDERS.
 */
export interface AIEnv { provider: string; model: string; geminiKey?: string; openaiKey?: string; openaiBaseUrl?: string; /** quota do provedor da plataforma: req/min (free do Gemini = 10) */ platformRpm?: number }
type Builder = (o: { apiKey: string; model: string; baseUrl?: string | null; fetchImpl: typeof fetch; mock: MockProvider }) => LLMProvider;

export const BUILDERS: Record<string, Builder> = {
  gemini: (o) => new GeminiProvider(o.apiKey, o.model, o.fetchImpl, o.baseUrl ?? undefined),
  openai_compatible: (o) => new OpenAICompatibleProvider(o.apiKey, o.model, o.baseUrl ?? undefined, o.fetchImpl),
  mock: (o) => o.mock,
};

export class DefaultLLMProviderFactory implements LLMProviderFactory {
  readonly mock = new MockProvider();
  /** fila global compartilhada por todas as lojas que usam a chave do sistema: respeita o rate limit do Gemini free */
  readonly platformLimiter: AILimiter;
  constructor(private readonly env: AIEnv, private readonly repos: Repositories, private readonly cipher: SecretCipher, private readonly fetchImpl: typeof fetch = fetch) {
    this.platformLimiter = new GlobalAILimiter(intervalFromRpm(env.platformRpm ?? 8));
  }
  forTenant(tenantId: string): LLMProvider {
    const cfg = this.repos.ai.getProvider(tenantId);
    // interruptor "usar minha própria chave": ligado = chave/provedor/modelo da loja; desligado = a IA do sistema
    const { own, custom, provider, model } = resolveAI(cfg, this.env);
    const tenantKey = own ? this.cipher.decrypt(cfg!.apiKeyEnc!) : null;
    const envKey = provider === 'gemini' ? this.env.geminiKey : provider === 'openai_compatible' ? this.env.openaiKey : 'mock';
    const apiKey = tenantKey ?? envKey;
    const build = BUILDERS[provider];
    if (!build || !apiKey) return this.mock; // sem chave configurada: modo demonstração determinístico
    const baseUrl = (custom ? cfg?.baseUrl : null) ?? (provider === 'openai_compatible' ? this.env.openaiBaseUrl : null);
    const raw = build({ apiKey, model, baseUrl, fetchImpl: this.fetchImpl, mock: this.mock });
    // só a chave do sistema entra na fila global; quando a loja usa a própria chave, ela decide o ritmo dela
    return own ? raw : new RateLimitedProvider(raw, this.platformLimiter);
  }
  platform(): LLMProvider {
    const { provider, model } = this.env;
    const apiKey = provider === 'gemini' ? this.env.geminiKey : provider === 'openai_compatible' ? this.env.openaiKey : 'mock';
    const build = BUILDERS[provider];
    if (!build || !apiKey) return this.mock;
    const raw = build({ apiKey, model, baseUrl: provider === 'openai_compatible' ? this.env.openaiBaseUrl : null, fetchImpl: this.fetchImpl, mock: this.mock });
    return new RateLimitedProvider(raw, this.platformLimiter);
  }
}
