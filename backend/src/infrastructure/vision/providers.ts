import type { AudioToTextProvider, AudioToTextResult, ImageToTextFactory, ImageToTextProvider, ImageToTextResult, LLMImage, Repositories, SecretCipher } from '../../ports';
import { postJson } from '../ai/http';
import { GEMINI_DEFAULT_MODEL, GEMINI_FALLBACK_MODELS } from '../ai/GeminiProvider';
import { DomainError } from '../../domain/errors';

/**
 * generateContent com o mesmo cuidado do chat: cada geração do Gemini aceita um jeito de desligar o raciocínio
 * (orçamento 0, nível mínimo ou nenhum); se o modelo recusar ("invalid argument"), tenta o próximo. Modelo ocupado
 * (503/429) ou sem resposta: tenta outro modelo com a mesma chave (cada modelo tem cota própria), como o chat.
 */
async function geminiGenerate(fetchImpl: typeof fetch, baseUrl: string, apiKey: string, model: string, parts: any[], cfg: Record<string, unknown>) {
  const models = [model, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== model)].slice(0, 3);
  let last: unknown;
  for (const m of models) {
    try { return await geminiOnce(fetchImpl, baseUrl, apiKey, m, parts, cfg); }
    catch (e) { if (!(e instanceof DomainError) || !/respondeu (503|429)|Falha ao chamar o provedor/.test(e.message)) throw e; last = e; }
  }
  throw last;
}
async function geminiOnce(fetchImpl: typeof fetch, baseUrl: string, apiKey: string, model: string, parts: any[], cfg: Record<string, unknown>) {
  const url = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const thinking: (Record<string, unknown> | null)[] = /flash/i.test(model) ? [{ thinkingBudget: 0 }, { thinkingLevel: 'minimal' }, null] : [null];
  for (let i = 0; ; i++) {
    const generationConfig = { ...cfg, ...(thinking[i] ? { thinkingConfig: thinking[i] } : {}) };
    try { return await postJson(fetchImpl, url, { 'x-goog-api-key': apiKey }, { contents: [{ role: 'user', parts }], generationConfig }); }
    catch (e) { if (i + 1 >= thinking.length || !(e instanceof DomainError) || !/respondeu 400: .*invalid argument/i.test(e.message)) throw e; }
  }
}
const textOf = (data: any) => String((data?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('')).trim();

/** Google Cloud Vision: images:annotate com TEXT_DETECTION (OCR) e LABEL_DETECTION. */
export class GoogleVisionOcrProvider implements ImageToTextProvider {
  readonly name = 'google_vision';
  constructor(private readonly apiKey: string, private readonly fetchImpl: typeof fetch = fetch, private readonly baseUrl = 'https://vision.googleapis.com') {}
  async extract(img: LLMImage): Promise<ImageToTextResult> {
    const data = await postJson(this.fetchImpl, `${this.baseUrl}/v1/images:annotate`, { 'x-goog-api-key': this.apiKey }, {
      requests: [{ image: { content: img.base64 }, features: [{ type: 'TEXT_DETECTION' }, { type: 'LABEL_DETECTION', maxResults: 5 }] }],
    });
    const r = data?.responses?.[0] ?? {};
    const text = String(r.fullTextAnnotation?.text ?? r.textAnnotations?.[0]?.description ?? '').trim().replace(/\s+\n/g, '\n').slice(0, 2000);
    const labels: string[] = (r.labelAnnotations ?? []).map((l: any) => String(l.description));
    return { text, labels, description: labels.length ? `foto com ${labels.slice(0, 3).join(', ').toLowerCase()}` : 'imagem', provider: this.name };
  }
}

/** Gemini Vision: imagem inline no generateContent para descrever e transcrever. */
export class GeminiVisionProvider implements ImageToTextProvider {
  readonly name = 'gemini_vision';
  constructor(private readonly apiKey: string, private readonly model = GEMINI_DEFAULT_MODEL, private readonly fetchImpl: typeof fetch = fetch, private readonly baseUrl = 'https://generativelanguage.googleapis.com') {}
  async extract(img: LLMImage): Promise<ImageToTextResult> {
    const prompt = 'Você recebe uma imagem enviada por um cliente de loja no WhatsApp (comprovante pix, foto de produto ou print). Responda exatamente em duas linhas:\nDESCRICAO: <uma frase curta em português>\nTEXTO: <texto visível transcrito, ou vazio>';
    const data = await geminiGenerate(this.fetchImpl, this.baseUrl, this.apiKey, this.model, [{ text: prompt }, { inlineData: { mimeType: img.mimeType, data: img.base64 } }], { temperature: 0.1, maxOutputTokens: 400 });
    const out = textOf(data);
    const description = out.match(/DESCRICAO:\s*(.*)/i)?.[1]?.trim() ?? out.split('\n')[0] ?? 'imagem';
    const text = out.match(/TEXTO:\s*([\s\S]*)/i)?.[1]?.trim() ?? '';
    return { text: text.slice(0, 2000), description: description.slice(0, 300), labels: [], provider: this.name };
  }
}

/** Gemini ouvindo o áudio: a mensagem de voz do cliente (ogg/opus do WhatsApp, mp3, m4a…) vira texto. */
export class GeminiAudioProvider implements AudioToTextProvider {
  readonly name = 'gemini_audio';
  constructor(private readonly apiKey: string, private readonly model = GEMINI_DEFAULT_MODEL, private readonly fetchImpl: typeof fetch = fetch, private readonly baseUrl = 'https://generativelanguage.googleapis.com') {}
  async transcribe(audio: { mimeType: string; base64: string }): Promise<AudioToTextResult> {
    const prompt = 'Transcreva em português, palavra por palavra, o áudio que um cliente mandou para uma loja pelo WhatsApp. Responda só com a transcrição, sem comentários nem aspas. Se não houver fala, responda exatamente: [sem fala]';
    const mimeType = audio.mimeType.split(';')[0]!.trim().toLowerCase() || 'audio/ogg';
    const data = await geminiGenerate(this.fetchImpl, this.baseUrl, this.apiKey, this.model, [{ text: prompt }, { inlineData: { mimeType, data: audio.base64 } }], { temperature: 0, maxOutputTokens: 1200 });
    const out = textOf(data);
    return { text: /^\[sem fala\]$/i.test(out) ? '' : out.slice(0, 4000), provider: this.name };
  }
}

/** Mock: "ouve" o áudio de teste (o texto depois de FALA: dentro do arquivo); sem isso, áudio sem fala. */
export class MockHearing implements AudioToTextProvider {
  readonly name = 'mock';
  async transcribe(audio: { mimeType: string; base64: string }): Promise<AudioToTextResult> {
    const raw = Buffer.from(audio.base64, 'base64').toString('utf8');
    return { text: raw.match(/FALA:\s*([^\n]+)/)?.[1]?.trim() ?? '', provider: this.name };
  }
}

/** Mock determinístico: "lê" um comprovante pix se o base64 decodificado contiver PIX. */
export class MockVision implements ImageToTextProvider {
  readonly name = 'mock';
  async extract(img: LLMImage): Promise<ImageToTextResult> {
    const raw = Buffer.from(img.base64, 'base64').toString('latin1');
    const valor = raw.match(/R\$\s?[\d.,]+/)?.[0];
    if (/pix/i.test(raw)) return { text: `Pix enviado${valor ? ` ${valor}` : ''}`, description: 'comprovante de pagamento pix', labels: ['Recibo'], provider: this.name };
    return { text: '', description: 'foto de produto', labels: ['Calçado'], provider: this.name };
  }
}

export interface VisionEnv { googleVisionKey?: string; geminiKey?: string; model?: string }

export class DefaultImageToTextFactory implements ImageToTextFactory {
  readonly mock = new MockVision();
  readonly hearing = new MockHearing();
  constructor(private readonly env: VisionEnv, private readonly repos: Repositories, private readonly cipher: SecretCipher, private readonly fetchImpl: typeof fetch = fetch) {}
  forTenant(tenantId: string, provider: string): ImageToTextProvider {
    const cfg = this.repos.ai.getProvider(tenantId);
    // mesmo interruptor da IA: desligado = chaves do sistema, ainda que a loja tenha salvo as dela
    const own = !!cfg?.useOwnKey;
    const tenantVisionKey = own && cfg?.visionKeyEnc ? this.cipher.decrypt(cfg.visionKeyEnc) : null;
    const tenantAiKey = own && cfg?.apiKeyEnc && (cfg.provider === 'gemini' || cfg.provider === 'env') ? this.cipher.decrypt(cfg.apiKeyEnc) : null;
    if (provider === 'google_vision') { const k = tenantVisionKey ?? this.env.googleVisionKey; return k ? new GoogleVisionOcrProvider(k, this.fetchImpl) : this.mock; }
    if (provider === 'gemini_vision') { const k = tenantVisionKey ?? tenantAiKey ?? this.env.geminiKey; return k ? new GeminiVisionProvider(k, this.env.model ?? GEMINI_DEFAULT_MODEL, this.fetchImpl) : this.mock; }
    return this.mock;
  }
  audioForTenant(tenantId: string): AudioToTextProvider {
    const cfg = this.repos.ai.getProvider(tenantId);
    const own = !!cfg?.useOwnKey;
    // a loja com chave própria do Gemini usa a dela; senão, a do sistema (a mesma da IA)
    const tenantAiKey = own && cfg?.apiKeyEnc && (cfg.provider === 'gemini' || cfg.provider === 'env') ? this.cipher.decrypt(cfg.apiKeyEnc) : null;
    const k = tenantAiKey ?? (own && cfg?.visionKeyEnc && cfg.visionProvider === 'gemini_vision' ? this.cipher.decrypt(cfg.visionKeyEnc) : null) ?? this.env.geminiKey;
    return k ? new GeminiAudioProvider(k, this.env.model ?? GEMINI_DEFAULT_MODEL, this.fetchImpl) : this.hearing;
  }
}
