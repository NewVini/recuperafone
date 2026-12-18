import type { LLMProvider, LLMRequest, LLMResponse } from '../../ports';
import { DomainError } from '../../domain/errors';
import { postJson } from './http';

/**
 * Modelo padrão: tem que ser da família "lite". Medido em 18/12/2026 com o prompt real de uma loja (7,8 KB):
 * gemini-3.5-flash, 3.6-flash e 3.7-flash não respondem (>40 s) e o 3.8-flash leva 23 s — todos estouram o
 * timeout de 20 s daqui, ou seja, o cliente nunca recebe resposta. Os "lite" respondem em 0,7 s.
 * (O gemini-2.5-flash, padrão antigo, deixou de ser liberado para chaves novas: devolve 404.)
 */
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash-lite';

/**
 * Google Gemini via REST: POST {base}/v1beta/models/{model}:generateContent, header x-goog-api-key.
 * Modelos "flash" pensam por padrão e o raciocínio consome o limite de saída (a resposta vinha cortada,
 * finishReason MAX_TOKENS): para atendimento por WhatsApp o raciocínio é desligado nesses modelos.
 */
/**
 * Se o modelo escolhido estiver sobrecarregado ou sem cota, a mesma chave tenta estes (cada modelo tem cota própria).
 * A ordem importa: a lista é cortada (3 na mídia, MAX_MODELS no chat), então toda vaga tem que ser um balde DIFERENTE.
 * Medido na chave de produção em 18/12/2026, com o free tier do gemini-3.5-flash-lite já esgotado:
 *   gemini-flash-lite-latest  -> 429 dizendo "model: gemini-3.5-flash-lite": é apelido do primário, mesmo balde.
 *                                Não devolver para esta lista: "latest" parece reserva e não é.
 *   gemini-3-flash-preview    -> 429 com "limit: 20": o free tier dele é 20 por dia, não serve de reserva.
 *   gemini-3.1-flash-lite -> 200 em 0,7 s, com 500 por dia só seu.
 *   gemini-3.5-flash / 3.6-flash / 3.7-flash -> têm balde próprio, mas NÃO respondem com prompt de loja
 *                                de verdade (>40 s); o 3.8-flash leva 23 s. Acima do timeout de 20 s: de
 *                                reserva só serviam para gastar 20 s antes de desistir. Fora da lista.
 *   gemini-3.1-flash-lite-preview -> 200 em 0,7 s (se divide balde com o 3.1-flash-lite eu não consegui medir
 *                                sem esgotar os dois; entra por último, custa 0,7 s e não atrapalha).
 * Os dois primeiros ficavam nas vagas 2 e 3 e empurravam o único modelo que respondia para fora do corte da mídia:
 * era por isso que áudio e imagem falhavam (59 e 34 erros em dois dias) enquanto a conversa, que tenta 4, passava.
 */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite-preview'];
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
