import type { LLMProvider, LLMRequest, LLMResponse } from '../../ports';
import { postJson } from './http';

/** Qualquer API compatível com OpenAI Chat Completions (OpenAI, Groq, OpenRouter, vLLM, Ollama…). */
export class OpenAICompatibleProvider implements LLMProvider {
  readonly name = 'openai_compatible';
  constructor(private readonly apiKey: string, private readonly model: string, private readonly baseUrl = 'https://api.openai.com/v1', private readonly fetchImpl: typeof fetch = fetch) {}
  async generate(req: LLMRequest): Promise<LLMResponse> {
    const messages: any[] = [{ role: 'system', content: req.system }];
    req.messages.forEach((m, i) => {
      if (i === req.messages.length - 1 && req.images?.length && m.role === 'user') messages.push({ role: 'user', content: [{ type: 'text', text: m.content }, ...req.images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mimeType};base64,${im.base64}` } }))] });
      else messages.push({ role: m.role, content: m.content });
    });
    const body: any = { model: req.model ?? this.model, messages, temperature: req.temperature ?? 0.4, max_tokens: req.maxTokens ?? 512 };
    if (req.json && !req.tools?.length) body.response_format = { type: 'json_object' };
    if (req.tools?.length) body.tools = req.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
    const data = await postJson(this.fetchImpl, `${this.baseUrl.replace(/\/$/, '')}/chat/completions`, { authorization: `Bearer ${this.apiKey}` }, body);
    const msg = data?.choices?.[0]?.message ?? {};
    return {
      text: String(msg.content ?? '').trim(),
      toolCalls: (msg.tool_calls ?? []).map((t: any) => { let args = {}; try { args = JSON.parse(t.function?.arguments ?? '{}'); } catch {} return { name: String(t.function?.name), args }; }),
      usage: { inputTokens: data?.usage?.prompt_tokens ?? 0, outputTokens: data?.usage?.completion_tokens ?? 0 },
    };
  }
}
