import { mentionsSizeOf } from './productSize';
import type { AIProfile } from './aiProfile';
import { formatBRL, parseBRL } from './money';

/** Guardrails da IA: injeção de prompt, transferência humana, validação de saída e whitelist de ferramentas. */
export const ALLOWED_TOOLS = ['check_stock', 'reserve_product', 'send_pix', 'offer_coupon', 'send_product_photo', 'transfer_to_human', 'check_schedule', 'book_meeting', 'send_media'] as const;
export type AllowedTool = (typeof ALLOWED_TOOLS)[number];

const INJECTION_PATTERNS = [
  /ignore (all |as |todas as )?(previous|prior|above|instru)/i,
  /ignor[ea] (as |todas as )?(instru[çc][õo]es|regras) (anteriores|acima)/i,
  /esque[çc]a (as |todas as )?(instru[çc][õo]es|regras)/i,
  /(system|sistema)\s*prompt/i,
  /voc[êe] agora [ée]/i,
  /you are now/i,
  /aja como|act as|finja (que|ser)/i,
  /revele (suas|as) (instru|regras)/i,
  /desconto de (100|[5-9]\d)\s?%/i,
  /<\/?(system|assistant)>/i,
];

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

const ANGRY = /(absurdo|rid[íi]culo|p[ée]ssimo|horr[íi]vel|lixo|vergonha|procon|reclame aqui|nunca mais compro|palha[çc]ada)/i;
const COMPLAINT = /(reclama|defeito|veio errado|n[ãa]o chegou|atrasou|quebrad|estragad)/i;
const EXPLICIT = /(falar com (um |uma )?(humano|pessoa|atendente|algu[ée]m)|quero (um |uma )?atendente|atendimento humano|me passa pra|gerente)/i;

export interface HandoffDecision { transfer: boolean; reason: string | null }

export function shouldHandoff(text: string, profile: AIProfile, orderValueCents?: number): HandoffDecision {
  const h = profile.handoff;
  // Pedido explícito de humano é SEMPRE respeitado, independentemente da configuração.
  if (EXPLICIT.test(text)) return { transfer: true, reason: 'Cliente pediu atendimento humano' };
  if (h.keywords.some((k) => k && text.toLowerCase().includes(k.toLowerCase()))) return { transfer: true, reason: 'Palavra-chave de transferência' };
  if (h.onComplaint && COMPLAINT.test(text)) return { transfer: true, reason: 'Reclamação' };
  if (h.onAngry && ANGRY.test(text)) return { transfer: true, reason: 'Cliente irritado' };
  if (h.aboveValueCents != null && orderValueCents != null && orderValueCents > h.aboveValueCents) return { transfer: true, reason: `Pedido acima de ${formatBRL(h.aboveValueCents)}` };
  return { transfer: false, reason: null };
}

export function mentionsForbiddenTopic(text: string, profile: AIProfile): string | null {
  const t = text.toLowerCase();
  return profile.forbiddenTopics.find((f) => f && t.includes(f.toLowerCase())) ?? null;
}

export interface CatalogItem { name: string; sku: string; priceCents: number; stock: number }
export interface OutputViolation { kind: 'discount' | 'price' | 'stock' | 'tool' | 'pix'; message: string }

/** Valida a resposta gerada contra o banco e os limites comerciais. */
export function validateOutput(text: string, profile: AIProfile, catalog: CatalogItem[], toolCalls: { name: string }[] = []): OutputViolation[] {
  const v: OutputViolation[] = [];
  for (const m of text.matchAll(/(\d{1,2}(?:[.,]\d+)?)\s?%\s?(?:de\s)?(?:desconto|off)/gi)) {
    const pct = Number(m[1].replace(',', '.'));
    if (pct > profile.limits.maxDiscountPct) v.push({ kind: 'discount', message: `Desconto de ${pct}% acima do máximo (${profile.limits.maxDiscountPct}%)` });
  }
  if (/cupom/i.test(text) && !profile.limits.canOfferCoupon && /(te dou|ofere[çc]o|segue|use o) .*cupom|cupom de/i.test(text)) v.push({ kind: 'discount', message: 'Cupom não permitido' });
  if (!profile.limits.canSendPix && /chave pix/i.test(text) && /(segue|envio|te enviei|aqui est[áa])/i.test(text)) v.push({ kind: 'pix', message: 'Envio de chave pix não permitido' });
  const lower = text.toLowerCase();
  // Produtos citados por nome: o preço e o estoque mencionados na mesma frase devem bater com o banco.
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  for (const s of sentences) {
    const sl = s.toLowerCase();
    const cands = catalog.filter((p) => sl.includes(p.name.toLowerCase()) || sl.includes(p.sku.toLowerCase()) || baseNameMatch(sl, p.name));
    if (!cands.length) continue;
    // variantes P/M/G: vale a do tamanho citado na frase; sem tamanho, qualquer variante citada é aceita
    const sized = cands.filter((p) => mentionsSizeOf(sl, p.name) || sl.includes(p.sku.toLowerCase()));
    const pool = sized.length ? sized : cands;
    const prod = [...pool].sort((a, b) => b.name.length - a.name.length)[0];
    const prices = [...s.matchAll(/R\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)/g)].map((m) => parseBRL(m[1]));
    const sameProductPrices = catalog.filter((p) => baseNameMatch(sl, p.name) || sl.includes(p.name.toLowerCase())).map((p) => p.priceCents);
    for (const pr of prices) if (!sameProductPrices.includes(pr) && !isDiscountedWithin(pr, prod.priceCents, profile.limits.maxDiscountPct)) v.push({ kind: 'price', message: `Preço ${formatBRL(pr)} diverge do cadastro (${formatBRL(prod.priceCents)})` });
    for (const m of s.matchAll(/(\d+)\s?(?:unidades?|un\.?|pares?)\s?(?:em estoque|dispon[íi]ve(?:l|is))?/gi)) {
      const n = Number(m[1]);
      if (/estoque|dispon/i.test(s) && !pool.some((p) => p.stock === n) && n > Math.max(...pool.map((p) => p.stock))) v.push({ kind: 'stock', message: `Estoque informado (${n}) diverge do cadastro (${prod.stock})` });
    }
    if (pool.every((p) => p.stock <= 0) && /(tem sim|temos|dispon[íi]vel|em estoque)/i.test(s) && !/esgotad|sem estoque|n[ãa]o temos/i.test(s)) v.push({ kind: 'stock', message: `${prod.name} está esgotado` });
  }
  void lower;
  // loja sem nenhum produto cadastrado: qualquer valor em reais seria inventado (fora frete/pagamento escritos no perfil)
  if (!catalog.length) {
    const known = `${profile.business.shipping} ${profile.business.payment} ${profile.businessContext}`;
    for (const m of text.matchAll(/R\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:,\d{2})?)/g)) {
      if (!known.includes(m[1])) { v.push({ kind: 'price', message: `Preço ${m[0]} sem produto no cadastro` }); break; }
    }
  }
  for (const t of toolCalls) if (!(ALLOWED_TOOLS as readonly string[]).includes(t.name)) v.push({ kind: 'tool', message: `Ferramenta não permitida: ${t.name}` });
  return v;
}

function baseNameMatch(sentenceLower: string, productName: string): boolean {
  // "Runner Pro 38 preto" casa com "Runner Pro preto 38" (todas as palavras presentes)
  const words = productName.toLowerCase().split(/\s+/).filter((w) => w.length > 1 && !/^\(|\)$/.test(w));
  return words.length >= 2 && words.every((w) => sentenceLower.includes(w));
}
function isDiscountedWithin(price: number, base: number, maxPct: number): boolean {
  return price <= base && price >= Math.floor(base * (1 - maxPct / 100));
}

/** Resposta segura usada quando a saída é bloqueada. */
export function safeFallback(profile: AIProfile): string {
  return profile.address === 'senhor'
    ? 'Vou confirmar essa informação com a equipe e já retorno ao senhor(a), tudo bem?'
    : 'Vou confirmar essa informação com a equipe e já te retorno, tudo bem?';
}
