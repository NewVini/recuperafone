import type { AIProviderConfig } from './entities';

/**
 * Qual IA a loja usa de fato. Interruptor "usar minha própria chave":
 * - ligado (e com chave salva): a chave da loja, com o provedor e o modelo que ela escolheu;
 * - desligado: a IA do sistema (provedor, modelo e chave do servidor), mesmo que haja chave salva.
 * O "Simulado" (testes/demonstração) não usa chave e vale nos dois casos.
 */
export function resolveAI(cfg: AIProviderConfig | null, env: { provider: string; model: string }) {
  const own = !!cfg?.useOwnKey && !!cfg.apiKeyEnc;
  const custom = !!cfg && cfg.provider !== 'env' && (own || cfg.provider === 'mock');
  return { own, custom, provider: custom ? cfg!.provider : env.provider, model: custom ? cfg!.model : env.model };
}
