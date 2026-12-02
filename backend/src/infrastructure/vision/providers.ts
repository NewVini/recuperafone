import type { ImageToTextFactory, ImageToTextProvider, ImageToTextResult, LLMImage, Repositories, SecretCipher } from '../../ports';
import { postJson } from '../ai/http';
import { GEMINI_DEFAULT_MODEL } from '../ai/GeminiProvider';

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
    const data = await postJson(this.fetchImpl, `${this.baseUrl}/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, { 'x-goog-api-key': this.apiKey }, {
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: img.mimeType, data: img.base64 } }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 400, ...(/flash/i.test(this.model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
    });
    const out = String((data?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('')).trim();
    const description = out.match(/DESCRICAO:\s*(.*)/i)?.[1]?.trim() ?? out.split('\n')[0] ?? 'imagem';
    const text = out.match(/TEXTO:\s*([\s\S]*)/i)?.[1]?.trim() ?? '';
    return { text: text.slice(0, 2000), description: description.slice(0, 300), labels: [], provider: this.name };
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
}
