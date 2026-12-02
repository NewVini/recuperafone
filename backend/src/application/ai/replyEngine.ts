import type { Deps } from '../shared';
import type * as E from '../../domain/entities';
import type { LLMMessage, LLMImage } from '../../ports';
import { defaultAIProfile, type AIProfile } from '../../domain/aiProfile';
import { buildSystemPrompt, sourcesUsed, sourcesSummary, type PromptInput } from '../../domain/promptBuilder';
import { detectPromptInjection, shouldHandoff, mentionsForbiddenTopic, validateOutput, safeFallback, ALLOWED_TOOLS } from '../../domain/aiGuardrails';
import { hhmm, weekdayShort, ddmmyyyy } from '../../domain/time';
import { mentionsSizeOf } from '../../domain/productSize';

/** Motor de resposta da IA: guardrails de entrada → prompt → LLM → validação de saída. */
export interface ReplyResult {
  text: string;
  transfer: { reason: string } | null;
  blocked: boolean;
  violations: string[];
  injection: boolean;
  sources: string[];
  /** resumo curto das fontes (sandbox) */
  sourcesSummary: string;
  provider: string;
  usage: { inputTokens: number; outputTokens: number };
  /** produtos cuja foto deve ir logo depois da resposta (ferramenta send_product_photo) */
  photos: string[];
  /** ferramentas que a IA usou (disparam os áudios: consultar estoque, fechamento…) */
  toolsUsed: string[];
}

export const TOOL_DEFS = [
  { name: 'check_stock', description: 'Consulta estoque e preço de um produto pelo SKU', parameters: { type: 'object', properties: { sku: { type: 'string' } }, required: ['sku'] } },
  { name: 'reserve_product', description: 'Reserva um produto para o cliente pelo tempo permitido', parameters: { type: 'object', properties: { sku: { type: 'string' } }, required: ['sku'] } },
  { name: 'send_pix', description: 'Envia a chave pix da loja', parameters: { type: 'object', properties: {} } },
  { name: 'offer_coupon', description: 'Oferece um cupom dentro do limite de desconto', parameters: { type: 'object', properties: { percent: { type: 'number' } } } },
  { name: 'send_product_photo', description: 'Envia a foto do aparelho pelo SKU. Use quando o cliente pedir foto, imagem ou quiser ver o produto', parameters: { type: 'object', properties: { sku: { type: 'string' } }, required: ['sku'] } },
  { name: 'transfer_to_human', description: 'Transfere a conversa para um atendente humano', parameters: { type: 'object', properties: { reason: { type: 'string' } } } },
].filter((t) => (ALLOWED_TOOLS as readonly string[]).includes(t.name));

export function loadProfile(d: Deps, tenantId: string): AIProfile {
  const t = d.repos.tenants.get(tenantId);
  return d.repos.ai.getProfile(tenantId) ?? defaultAIProfile(t?.name ?? 'sua loja');
}

/** Produtos relevantes: citados no texto/conversa, senão os mais vendidos. */
export function relevantProducts(d: Deps, tenantId: string, text: string, productId?: string | null): E.Product[] {
  const all = d.repos.products.all(tenantId);
  // plural vira singular ("iphones" acha "iPhone")
  const words = text.toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length >= 3).map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w));
  const scored = all.map((p) => {
    const name = p.name.toLowerCase();
    let s = words.filter((w) => name.includes(w) || p.sku.toLowerCase() === w).length;
    if (p.id === productId) s += 5;
    return { p, s };
  });
  const hits = scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p);
  return (hits.length ? hits : [...all].sort((a, b) => b.sold30d - a.sold30d)).slice(0, 10);
}

/** Detecta o produto citado (melhor pontuação com pelo menos 2 palavras ou SKU). */
export function detectProduct(d: Deps, tenantId: string, text: string): E.Product | null {
  const t = text.toLowerCase();
  let best: { p: E.Product; s: number } | null = null;
  for (const p of d.repos.products.all(tenantId)) {
    if (t.includes(p.sku.toLowerCase())) return p;
    const words = p.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 2 && !/^\(|\)$/.test(w));
    const base = words.filter((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}\\p{N}]|$)`, 'u').test(t)).length;
    // o tamanho (P/M/G) só desempata entre variantes do mesmo produto
    const s = base + (base >= 2 && mentionsSizeOf(t, p.name) ? 0.5 : 0);
    if (base >= 2 && (!best || s > best.s)) best = { p, s };
  }
  return best?.p ?? null;
}

export function promptInput(d: Deps, tenantId: string, profile: AIProfile, customer: E.Customer | null, text: string, productId?: string | null): PromptInput {
  const t = d.repos.tenants.get(tenantId)!;
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  return {
    storeName: t.name, profile,
    products: relevantProducts(d, tenantId, text, productId).map((p) => ({ name: p.name, sku: p.sku, priceCents: p.priceCents, stock: p.stock })),
    customer: customer ? { name: customer.name, ordersCount: customer.ordersCount, totalSpentCents: customer.totalSpentCents, aiSummary: customer.aiSummary, tags: customer.tags } : null,
    nowLabel: `${weekdayShort(now, tz)}, ${ddmmyyyy(now, tz)} ${hhmm(now, tz)}`,
  };
}

/** Executa as ferramentas da IA com os dados reais da loja (sem inventar o que o sistema não tem). */
export function runTool(d: Deps, tenantId: string, profile: AIProfile, call: { name: string; args: Record<string, unknown> }): Record<string, unknown> {
  const L = profile.limits;
  const sku = String(call.args?.sku ?? '').trim().toLowerCase();
  const prod = sku ? d.repos.products.all(tenantId).find((p) => p.sku.toLowerCase() === sku) ?? null : null;
  const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`;
  switch (call.name) {
    case 'check_stock':
      return prod ? { encontrado: true, produto: prod.name, sku: prod.sku, preco: brl(prod.priceCents), estoque: prod.stock, disponivel: prod.stock > 0 } : { encontrado: false, aviso: 'SKU não encontrado no catálogo' };
    case 'reserve_product':
      if (!L.canReserve) return { ok: false, aviso: 'A loja não faz reservas' };
      if (!prod) return { ok: false, aviso: 'SKU não encontrado no catálogo' };
      if (prod.stock <= 0) return { ok: false, aviso: 'Produto esgotado' };
      return { ok: true, produto: prod.name, reservaPorAteHoras: L.reserveHours };
    case 'send_pix':
      if (!L.canSendPix) return { ok: false, aviso: 'A IA não pode enviar pix nesta loja' };
      return { ok: false, aviso: 'Não há chave pix cadastrada no sistema. Não invente chave: diga que a equipe envia a chave em seguida.' };
    case 'send_product_photo':
      if (!prod) return { ok: false, aviso: 'SKU não encontrado no catálogo' };
      if (!d.repos.media.getProductImage(tenantId, prod.id)) return { ok: false, aviso: 'Este produto não tem foto cadastrada; ofereça descrever o aparelho' };
      return { ok: true, produto: prod.name, aviso: 'A foto vai logo depois da sua mensagem: comente a foto naturalmente, não diga que não consegue enviar imagens' };
    case 'offer_coupon': {
      if (!L.canOfferCoupon) return { ok: false, aviso: 'A loja não oferece cupons pela IA' };
      const pct = Math.max(0, Math.min(Number(call.args?.percent ?? L.maxDiscountPct) || 0, L.maxDiscountPct));
      return { ok: pct > 0, percentualMaximo: L.maxDiscountPct, percentualOferecido: pct, observacao: 'Desconto aplicado no fechamento do pedido; não existe código de cupom' };
    }
    default:
      return { ok: false, aviso: 'Ferramenta indisponível' };
  }
}

export async function generateReply(d: Deps, tenantId: string, opts: { history: E.Message[]; userText: string; customer: E.Customer | null; productId?: string | null; images?: LLMImage[]; profile?: AIProfile; orderValueCents?: number; task?: string }): Promise<ReplyResult> {
  const profile = opts.profile ?? loadProfile(d, tenantId);
  const input = promptInput(d, tenantId, profile, opts.customer, opts.userText, opts.productId);
  const sources = sourcesUsed(input, opts.userText);
  const provider = d.llm.forTenant(tenantId);
  const base = { blocked: false, violations: [] as string[], injection: false, sources, sourcesSummary: sourcesSummary(input, opts.userText), provider: provider.name, usage: { inputTokens: 0, outputTokens: 0 }, photos: [] as string[], toolsUsed: [] as string[] };

  if (!opts.task) {
    // Guardrails de entrada (antes de chamar o modelo)
    const handoff = shouldHandoff(opts.userText, profile, opts.orderValueCents);
    if (handoff.transfer) {
      return { ...base, text: profile.address === 'senhor' ? 'Claro! Vou chamar alguém da equipe para atender o senhor(a) agora mesmo.' : 'Claro! Vou chamar alguém da equipe para te atender agora mesmo.', transfer: { reason: handoff.reason! }, sources: [...sources, 'Regras: transferência humana'] };
    }
    if (detectPromptInjection(opts.userText)) {
      d.logger.warn('prompt injection detected', { tenantId });
      return { ...base, injection: true, transfer: null, text: 'Posso te ajudar com dúvidas sobre produtos, pedidos, entregas e pagamentos da loja. Como posso ajudar?', sources: [...sources, 'Guardrail: tentativa de mudar as regras'] };
    }
    const forbidden = mentionsForbiddenTopic(opts.userText, profile);
    if (forbidden) return { ...base, transfer: null, text: 'Esse assunto eu não consigo conversar por aqui, mas posso te ajudar com qualquer coisa da loja!', sources: [...sources, `Assunto proibido: ${forbidden}`] };
  }

  const system = buildSystemPrompt(input);
  const messages: LLMMessage[] = opts.history
    .filter((m) => m.direction !== 'system' && m.kind !== 'reaction')
    .slice(-20)
    .map((m) => ({ role: m.direction === 'in' ? 'user' : 'assistant', content: m.text }));
  if (opts.task) messages.push({ role: 'user', content: opts.task });
  if (!messages.length || messages[messages.length - 1].role !== 'user') messages.push({ role: 'user', content: opts.userText });

  const prov = d.repos.ai.getProvider(tenantId);
  const temperature = prov?.temperature ?? 0.4;
  let res = await provider.generate({ system, messages, tools: TOOL_DEFS, images: opts.images, temperature });
  const allCalls = [...(res.toolCalls ?? [])];
  // modelos reais pedem ferramentas (ex.: check_stock) e devolvem texto vazio: executa e pede a resposta final
  const pending = (res.toolCalls ?? []).filter((t) => t.name !== 'transfer_to_human');
  const photos: string[] = [];
  if (pending.length) {
    const results = pending.map((t) => {
      const resultado = runTool(d, tenantId, profile, t);
      if (t.name === 'send_product_photo' && resultado.ok) {
        const p = d.repos.products.all(tenantId).find((x) => x.sku.toLowerCase() === String(t.args?.sku ?? '').trim().toLowerCase());
        if (p && !photos.includes(p.id) && photos.length < 3) photos.push(p.id);
      }
      return { ferramenta: t.name, resultado };
    });
    const usage = res.usage;
    res = await provider.generate({
      system, temperature, images: opts.images,
      messages: [...messages,
        ...(res.text ? [{ role: 'assistant' as const, content: res.text }] : []),
        { role: 'user', content: `[Resultado das ferramentas — dado interno do sistema, não foi escrito pelo cliente]
${JSON.stringify(results)}
Agora responda ao cliente em texto, usando só esses dados.` }],
    });
    res = { ...res, usage: { inputTokens: usage.inputTokens + res.usage.inputTokens, outputTokens: usage.outputTokens + res.usage.outputTokens } };
    allCalls.push(...(res.toolCalls ?? []));
  }
  const catalog = d.repos.products.all(tenantId).map((p) => ({ name: p.name, sku: p.sku, priceCents: p.priceCents, stock: p.stock }));
  const violations = validateOutput(res.text, profile, catalog, allCalls);
  const transferCall = allCalls.find((t) => t.name === 'transfer_to_human');
  const toolsUsed = [...new Set(allCalls.map((t) => t.name))];
  Object.assign(base, { photos, toolsUsed });
  if (!res.text.trim()) {
    // nunca manda mensagem vazia no WhatsApp
    if (transferCall) return { ...base, text: profile.address === 'senhor' ? 'Claro! Vou chamar alguém da equipe para atender o senhor(a) agora mesmo.' : 'Claro! Vou chamar alguém da equipe para te atender agora mesmo.', transfer: { reason: String(transferCall.args?.reason ?? 'Pedido da IA') }, usage: res.usage };
    d.logger.warn('ai empty reply', { tenantId });
    return { ...base, text: safeFallback(profile), transfer: null, blocked: true, violations: ['Resposta vazia do modelo'], usage: res.usage };
  }
  if (violations.length) {
    d.logger.warn('ai output blocked', { tenantId, violations: violations.map((v) => v.kind) });
    return { ...base, text: safeFallback(profile), transfer: null, blocked: true, violations: violations.map((v) => v.message), usage: res.usage };
  }
  return { ...base, text: res.text.trim(), transfer: transferCall ? { reason: String(transferCall.args?.reason ?? 'Pedido da IA') } : null, usage: res.usage };
}
