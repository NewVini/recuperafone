import type { LLMProvider, LLMRequest, LLMResponse } from '../../ports';

/**
 * MockProvider determinístico (testes e demos offline). Lê o bloco "Estoque relevante" do prompt de sistema
 * para responder com preço e estoque reais, e respeita o tom configurado.
 */
export class MockProvider implements LLMProvider {
  readonly name = 'mock';
  calls: LLMRequest[] = [];
  async generate(req: LLMRequest): Promise<LLMResponse> {
    this.calls.push(req);
    const last = req.messages[req.messages.length - 1]?.content ?? '';
    const t = last.toLowerCase();
    const name = req.system.match(/Você é ([^,]+), assistente de vendas da loja "([^"]+)"/);
    const assistant = name?.[1] ?? 'Rê'; const store = name?.[2] ?? 'loja';
    const formal = /Tom: formal/.test(req.system); const direct = /Tom: direto/.test(req.system);
    const products = [...req.system.matchAll(/^- (.+?) \(SKU ([^)]+)\): (R\$ [\d.,]+) · (?:(\d+) un\. em estoque|ESGOTADO)/gm)].map((m) => ({ name: m[1], sku: m[2], price: m[3], stock: m[4] ? Number(m[4]) : 0 }));
    const usage = { inputTokens: Math.ceil((req.system.length + last.length) / 4), outputTokens: 30 };
    const fu = last.match(/^\[FOLLOWUP (\d)\].*Modelo: ([\s\S]*)$/);
    if (fu) return { text: fu[2].trim(), usage };
    const re = last.match(/^\[REATIVACAO\].*Modelo: ([\s\S]*)$/);
    if (re) return { text: re[1].trim(), usage };
    if (/^imagem:/i.test(last) && /pix|comprovante|pagamento/i.test(last)) return { text: 'Recebi seu comprovante! Já vou confirmar o pagamento com a equipe.', usage };
    if (/pix|pagar|fechado|fechar/.test(t)) {
      const p = products.find((x) => x.stock > 0);
      return { text: p ? `Perfeito! Total de ${p.price}. Te enviei a chave pix logo abaixo.` : 'Perfeito! Te enviei a chave pix logo abaixo.', usage, toolCalls: [{ name: 'send_pix', args: {} }] };
    }
    const asked = products.find((p) => p.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 2).filter((w) => new RegExp(`(^|\\W)${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`).test(t)).length >= 2);
    if (asked && asked.stock > 0 && /frete|entrega|prazo/.test(t)) {
      // "Tem o Trail X no 40? Quanto fica o frete pra Sobral?" → estoque + prazo da cidade + pede CEP
      const city = last.match(/\b(?:pra|para|em)\s+([A-ZÀ-Ú][\p{L}]+(?:\s+[A-ZÀ-Ú][\p{L}]+)*)/u)?.[1];
      const dl = req.system.match(/- Prazos: (.+)/)?.[1] ?? '';
      const parts = Object.fromEntries(dl.split(/\.\s*/).map((x) => x.split(/:\s*/)).filter((x) => x.length === 2).map(([k, v]) => [k.trim().toLowerCase(), v.trim()]));
      const prazo = city ? (parts[city.toLowerCase()] ?? parts['demais cidades']) : null;
      const where = city && prazo ? ` Para ${city} o prazo é de ${prazo.replace(/^em até/, 'até')}.` : '';
      return { text: `Tem sim! ${asked.name}, ${asked.stock} em estoque, ${asked.price}.${where} Me passa seu CEP que calculo o frete?`, usage };
    }
    if (/frete|entrega|prazo/.test(t)) {
      const ship = req.system.match(/- Frete: (.+)/)?.[1]; const dl = req.system.match(/- Prazos: (.+)/)?.[1];
      return { text: `Sobre a entrega: ${[dl, ship].filter((x) => x && x !== '-').join('. ') || 'consigo verificar para você'}.`, usage };
    }
    const hit = products.find((p) => p.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 2).filter((w) => t.includes(w)).length >= 2);
    if (hit) {
      if (hit.stock <= 0) return { text: `Poxa, o ${hit.name} está esgotado no momento. Posso te avisar quando chegar?`, usage };
      if (direct) return { text: `Tem! ${hit.name}, ${hit.price}, ${hit.stock} ${hit.stock === 1 ? 'unidade' : 'unidades'} em estoque. Separo?`, usage };
      if (formal) return { text: `Olá! Temos o ${hit.name}, com ${hit.stock} ${hit.stock === 1 ? 'unidade' : 'unidades'} em estoque, por ${hit.price}. Deseja reservar?`, usage };
      return { text: `Tem sim: ${hit.name}, ${hit.stock} ${hit.stock === 1 ? 'unidade' : 'unidades'} em estoque, por ${hit.price}. Quer que eu separe um pra você?`, usage };
    }
    if (formal) return { text: `Olá, tudo bem? Sou ${assistant}, assistente da ${store}. Como posso ajudar?`, usage };
    return { text: `Oi! Aqui é ${assistant === 'Rê' ? 'a Rê' : assistant}, da ${store}. Como posso te ajudar?`, usage };
  }
}
