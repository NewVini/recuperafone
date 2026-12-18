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
 * Se o modelo escolhido estiver sobrecarregado ou sem cota, a mesma chave tenta estes.
 * Uma reserva só vale se for (a) um balde de cota DIFERENTE e (b) rápida o bastante para o timeout de 20 s.
 * Tudo abaixo foi medido na chave de produção em 18/12/2026, com o prompt real de uma loja (7,8 KB).
 * No free tier só sobraram DOIS baldes utilizáveis — por isso a lista tem só dois nomes:
 *
 *   gemini-3.5-flash-lite          200 em 0,7 s   500/dia  balde próprio
 *   gemini-3.1-flash-lite          200 em 0,7 s   500/dia  balde próprio
 *
 * Reprovados, para ninguém devolver à lista:
 *   gemini-flash-lite-latest       429 dizendo "model: gemini-3.5-flash-lite"  -> apelido, mesmo balde
 *   gemini-3.1-flash-lite-preview  429 dizendo "model: gemini-3.1-flash-lite"  -> apelido, mesmo balde
 *   gemini-3-flash-preview         429 com "limit: 20"                         -> 20/dia, não é reserva
 *   gemini-3.5-flash / 3.6-flash   sem resposta em 40 s                        -> estoura o timeout
 *   gemini-3.7-flash               sem resposta em 25 s                        -> estoura o timeout
 *   gemini-3.8-flash               200, mas em 23 s                            -> estoura o timeout
 *   gemini-2.5-flash / -flash-lite 404 "no longer available to new users"
 *
 * Teto do free tier, somando os dois baldes: 1000 respostas por dia para a plataforma inteira. Acima disso a
 * saída é chave própria por loja (cada projeto do Google tem os 500 dele), não mais modelo nesta lista.
 */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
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
