import type { LLMProvider, LLMRequest, LLMResponse } from '../../ports';

/**
 * Wrapper que serializa as chamadas ao LLM respeitando um intervalo mínimo entre elas. Protege a chave free do
 * Gemini (10 req/min) quando muitas conversas respondem ao mesmo tempo: cada pedido pega vez numa fila FIFO e
 * só dispara quando o próximo slot libera. O debounce da conversa (ritmo humano) já agrupa rajadas de uma mesma
 * pessoa numa única chamada; este limitador cuida da soma de todas as lojas/conversas ativas no mesmo momento.
 */
export interface AILimiter {
  readonly minIntervalMs: number;
  acquire(signal?: AbortSignal): Promise<void>;
  pending(): number;
}

export class GlobalAILimiter implements AILimiter {
  readonly minIntervalMs: number;
  private nextAvailableAt = 0;
  private queue = 0;
  constructor(minIntervalMs: number) { this.minIntervalMs = Math.max(0, minIntervalMs); }
  async acquire(signal?: AbortSignal) {
    if (this.minIntervalMs === 0) return;
    this.queue += 1;
    try {
      const now = Date.now();
      const my = Math.max(now, this.nextAvailableAt);
      this.nextAvailableAt = my + this.minIntervalMs;
      const wait = my - now;
      if (wait > 0) await new Promise<void>((res, rej) => {
        const t = setTimeout(res, wait);
        signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('aborted')); }, { once: true });
      });
    } finally { this.queue -= 1; }
  }
  pending() { return this.queue; }
}

export class RateLimitedProvider implements LLMProvider {
  readonly name: string;
  constructor(private readonly inner: LLMProvider, private readonly limiter: AILimiter) { this.name = inner.name; }
  async generate(req: LLMRequest): Promise<LLMResponse> {
    await this.limiter.acquire();
    return this.inner.generate(req);
  }
}

/** Número de requisições/minuto permitidas; retorna o intervalo mínimo em ms entre uma e a próxima. */
export function intervalFromRpm(rpm: number): number {
  if (!Number.isFinite(rpm) || rpm <= 0) return 0;
  return Math.max(0, Math.round(60_000 / rpm));
}
