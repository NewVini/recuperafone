import type { LLMProvider, LLMRequest, LLMResponse } from '../../ports';
import { DomainError } from '../../domain/errors';
import { postJson } from './http';

/** Modelo padrão: o gemini-2.5-flash não é mais liberado para chaves novas. */
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash';

/**
 * Google Gemini via REST: POST {base}/v1beta/models/{model}:generateContent, header x-goog-api-key.
 * Modelos "flash" pensam por padrão e o raciocínio consome o limite de saída (a resposta vinha cortada,
 * finishReason MAX_TOKENS): para atendimento por WhatsApp o raciocínio é desligado nesses modelos.
 */
/** Se o modelo escolhido estiver sobrecarregado ou sem cota, a mesma chave tenta estes (cada modelo tem cota própria). */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite', 'gemini-3.5-flash'];
/** no máximo 4 modelos por resposta: o cliente não pode ficar esperando a fila inteira de reservas */
const MAX_MODELS = 4;
const overloaded = (e: unknown) => e instanceof DomainError && /respondeu (503|429)/.test(e.message);
/** modelo travado (sem resposta no prazo) ou rede: também vale tentar outro modelo */
const unavailable = (e: unknown) => overloaded(e) || (e instanceof DomainError && /Falha ao chamar o provedor/.test(e.message));

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';
  constructor(private readonly apiKey: string, private readonly model = GEMINI_DEFAULT_MODEL, private readonly fetchImpl: typeof fetch = fetch, private readonly baseUrl = 'https://generativelanguage.googleapis.com', private readonly retryDelayMs = 1500, private readonly timeoutMs = 20_000) {}
  async generate(req: LLMRequest): Promise<LLMResponse> {
    const contents = req.messages.map((m, i) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }, ...(i === req.messages.length - 1 && req.images?.length ? req.images.map((im) => ({ inlineData: { mimeType: im.mimeType, data: im.base64 } })) : [])],
    }));
    const first = req.model ?? this.model;
    const models = [first, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== first)].slice(0, MAX_MODELS);
    let last: unknown;
    for (let i = 0; i < models.length; i++) {
      try { return await this.generateWith(models[i], req, contents, i === 0); }
      catch (e) { if (!unavailable(e)) throw e; last = e; }
    }
    throw last;
  }

  private async generateWith(model: string, req: LLMRequest, contents: any[], retry: boolean): Promise<LLMResponse> {
    const flash = /flash/i.test(model);
    const generationConfig: Record<string, unknown> = { temperature: req.temperature ?? 0.4, maxOutputTokens: req.maxTokens ?? (flash ? 1024 : 4096) };
    if (req.json && !req.tools?.length) generationConfig.responseMimeType = 'application/json';
    const body: any = { systemInstruction: { parts: [{ text: req.system }] }, contents, generationConfig };
    if (req.tools?.length) body.tools = [{ functionDeclarations: req.tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })) }];
    const url = `${this.baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    // cada geração de modelo aceita um jeito de desligar o raciocínio: se recusar ("invalid argument"), tenta o próximo
    const thinking: (Record<string, unknown> | null)[] = flash ? [{ thinkingBudget: 0 }, { thinkingLevel: 'minimal' }, null] : [null];
    const post = async () => {
      for (let i = 0; ; i++) {
        if (thinking[i]) generationConfig.thinkingConfig = thinking[i]; else delete generationConfig.thinkingConfig;
        try { return await postJson(this.fetchImpl, url, { 'x-goog-api-key': this.apiKey }, body, req.timeoutMs ?? this.timeoutMs); }
        catch (e) { if (i + 1 >= thinking.length || !(e instanceof DomainError) || !/respondeu 400: .*invalid argument/i.test(e.message)) throw e; }
      }
    };
    let data: any;
    try { data = await post(); }
    catch (e) {
      // 503 (modelo sobrecarregado) e 429 (cota momentânea) costumam passar em segundos: uma nova tentativa no mesmo modelo
      if (!retry || !overloaded(e)) throw e;
      await new Promise((r) => setTimeout(r, this.retryDelayMs));
      data = await post();
    }
    const parts: any[] = data?.candidates?.[0]?.content?.parts ?? [];
    return {
      text: parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim(),
      toolCalls: parts.filter((p) => p.functionCall).map((p) => ({ name: String(p.functionCall.name), args: p.functionCall.args ?? {} })),
      usage: { inputTokens: data?.usageMetadata?.promptTokenCount ?? 0, outputTokens: data?.usageMetadata?.candidatesTokenCount ?? 0 },
    };
  }
}
