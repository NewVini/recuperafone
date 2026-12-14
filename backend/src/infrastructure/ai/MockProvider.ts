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
    // assistente do flow builder: plano determinístico pelo que a pessoa pediu (testes e demonstração sem chave)
    if (req.system.includes('[ASSISTENTE_DO_FLUXO]')) return { text: JSON.stringify(mockFlowPlan(last)), usage };
    // resumo do cliente: junta as falas do cliente (determinístico, para testes e demonstração)
    if (req.system.includes('[RESUMO_DO_CLIENTE]')) {
      const said = [...last.matchAll(/^Cliente: (.+)$/gm)].map((m) => m[1]).slice(-3);
      const nome = last.match(/^Contexto anterior do cliente (.+?):/m)?.[1] ?? 'O cliente';
      const notas = [...last.matchAll(/^- [^:]+: (.+)$/gm)].map((m) => m[1]).slice(-1);
      return { text: JSON.stringify({ cliente: `${nome} perguntou: ${said.join(' / ')}${notas.length ? `. Equipe anotou: ${notas[0]}` : ''}`, curto: `Interesse: ${said[0] ?? 'atendimento'}`, conversa: `Cliente disse: ${said.at(-1) ?? '—'}`, assunto: 'Atendimento' }), usage };
    }
    const fu = last.match(/^\[FOLLOWUP (\d)\].*Modelo: ([\s\S]*)$/);
    if (fu) return { text: fu[2].trim(), usage };
    const re = last.match(/^\[REATIVACAO\].*Modelo: ([\s\S]*)$/);
    if (re) return { text: re[1].trim(), usage };
    // galeria: cliente pede vídeo/demonstração → envia a mídia que a descrição indica
    const media = mockMedia(req.system, last);
    if (media) return { ...media, usage };
    // agenda de reuniões: oferece os horários do prompt, marca o escolhido e confirma com o resultado da ferramenta
    const meet = mockMeeting(req.system, last);
    if (meet) return { ...meet, usage };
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

/** Plano de fluxo de mentira (sem IA de verdade): reconhece follow-up, assistência, clientes VIP e reativação. */
export function mockFlowPlan(text: string) {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const filas: any[] = [];
  const pull = /puxa|puxar|quem pegar|fila de espera|aguardando/.test(t);
  if (/follow|sumiu|nao respond|parou de responder|recupera/.test(t)) {
    filas.push({ nome: 'Follow-up de quem sumiu', recuperacao: true, quando: [[{ campo: 'intent', op: 'eq', valor: 'comprar_celular' }, { campo: 'last_customer_reply', op: 'more_than_ago', valor: '2 horas' }]],
      etapas: [{ acao: 'ai_followup', titulo: 'Follow-up 1', detalhe: 'Retoma o produto e a dúvida que ficou' }, { espera: { quantidade: 1, unidade: 'd' } }, { acao: 'send_audio', titulo: 'Áudio de follow-up', detalhe: 'follow_up' },
        { espera: { quantidade: 2, unidade: 'd' } }, { acao: 'offer_coupon', titulo: 'Follow-up 2 com condição', detalhe: 'Até 5% para fechar hoje' }, { espera: { quantidade: 2, unidade: 'd' } }, { acao: 'assign_agent', titulo: 'Equipe faz o último contato' }] });
  }
  if (/vip|gastou|melhores clientes/.test(t)) filas.push({ nome: 'Clientes VIP', quando: [[{ campo: 'total_spent', op: 'gt', valor: 'R$ 2.000' }]], distribuicao: pull ? 'pull' : 'auto', etapas: [{ acao: 'assign_agent', titulo: 'Atendimento VIP' }] });
  if (/assistencia|conserto|tecnic|garantia/.test(t)) filas.push({ nome: 'Assistência técnica', quando: [[{ campo: 'intent', op: 'eq', valor: 'assistencia' }]], distribuicao: pull ? 'pull' : 'auto', etapas: [{ acao: 'assign_agent', titulo: 'Técnico assume' }] });
  if (/reativ|antigos|30 dias|sumidos/.test(t)) filas.push({ nome: 'Reativação', quando: [[{ campo: 'last_customer_reply', op: 'more_than_ago', valor: '30 dias' }]], etapas: [{ acao: 'reactivation', titulo: 'Mensagem de reativação' }] });
  if (/compra|celular|vend/.test(t) && !filas.some((f) => f.nome === 'Quer comprar celular')) filas.push({ nome: 'Quer comprar celular', quando: [[{ campo: 'intent', op: 'eq', valor: 'comprar_celular' }]], etapas: [] });
  filas.push({ nome: 'Atendimento', quando: [], etapas: [] });
  const nomes = filas.map((f) => f.nome).join(', ');
  return { resposta: `Montei o fluxo com ${filas.length} filas: ${nomes}. Confira no desenho e salve quando estiver bom.`, fluxo: { filas } };
}

/** Reunião (sem IA de verdade): oferece a sugestão do bloco "Agenda de reuniões" e marca o horário que o cliente citar. */
function mockMedia(system: string, last: string): { text: string; toolCalls?: { name: string; args: Record<string, unknown> }[] } | null {
  if (last.startsWith('[Resultado das ferramentas')) {
    const sent = /"ferramenta":"send_media","resultado":\{"ok":true/.test(last);
    return sent ? { text: 'Te mandei o vídeo aqui embaixo. Qualquer dúvida me chama!' } : null;
  }
  if (!system.includes('# Galeria de mídia da loja') || !/v[íi]deo|demonstra|mostra(r)? como funciona/i.test(last)) return null;
  const items = [...system.matchAll(/^- (lib_\S+) · (\S+) "([^"]+)"(?:: (.*))?$/gm)];
  const words = last.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
  const pick = items.find((m) => words.some((w) => `${m[3]} ${m[4] ?? ''}`.toLowerCase().includes(w))) ?? items[0];
  return pick ? { text: '', toolCalls: [{ name: 'send_media', args: { midia: pick[1], legenda: `Olha o ${pick[3]}` } }] } : null;
}

function mockMeeting(system: string, last: string): { text: string; toolCalls?: { name: string; args: Record<string, unknown> }[] } | null {
  if (last.startsWith('[Resultado das ferramentas')) {
    const m = last.match(/\[(\{[\s\S]*\})\]/);
    let res: any[] = [];
    try { res = JSON.parse(`[${m?.[1] ?? ''}]`); } catch { /* sem resultado legível */ }
    const book = res.find((x) => x.ferramenta === 'book_meeting')?.resultado;
    if (!book) return null;
    if (book.ok) return { text: `Fechado! Sua reunião ficou para ${book.quando}.${book.link ? ` Confirme por aqui: ${book.link}` : ''}` };
    const alt = (book.alternativas ?? []).map((x: any) => x.quando).join(' ou ');
    return { text: alt ? `Esse horário acabou de ser preenchido. Pode ser ${alt}?` : 'Esse horário não está mais livre. Já te passo outras opções.' };
  }
  if (!system.includes('# Agenda de reuniões')) return null;
  const t = last.toLowerCase();
  if (!/reuni|hor[áa]rio|agenda|marcar|demonstra|pode ser|amanh|\d{1,2}(:\d{2}|h)/.test(t)) return null;
  if (/não foi possível ler a agenda|não há horário livre/i.test(system)) return { text: 'Vou confirmar o melhor horário com a equipe e já te retorno.', toolCalls: [{ name: 'transfer_to_human', args: { reason: 'Marcar reunião' } }] };
  const year = system.match(/# Agora\n\S+ (\d{2})\/(\d{2})\/(\d{4})/)?.[3];
  const lines = [...system.matchAll(/^- \S+, (\d{2})\/(\d{2})( \((?:hoje|amanhã)\))?: (.+)$/gm)];
  const hm = t.match(/(\d{1,2})(?::(\d{2})|h(\d{2})?)/);
  if (hm && year && /pode ser|fechado|confirmo|quero|esse|prefiro|às|as /.test(t)) {
    const hh = String(Number(hm[1])).padStart(2, '0'); const mm = hm[2] ?? hm[3] ?? '00';
    const time = `${hh}:${mm}`;
    const dayWanted = t.match(/(\d{2})\/(\d{2})/);
    const line = lines.find((l) => (dayWanted ? l[1] === dayWanted[1] && l[2] === dayWanted[2] : /amanhã/.test(t) ? /amanhã/.test(l[3] ?? '') : /hoje/.test(t) ? /hoje/.test(l[3] ?? '') : true) && l[4].split(/,\s*/).includes(time))
      ?? (dayWanted ? { 1: dayWanted[1], 2: dayWanted[2] } as any : null);
    if (line) return { text: '', toolCalls: [{ name: 'book_meeting', args: { inicio: `${year}-${line[2]}-${line[1]}T${time}` } }] };
  }
  const sug = system.match(/Sugestão agora: (.+)\.$/m)?.[1];
  return sug ? { text: `Tenho ${sug}. Qual fica melhor pra você?` } : null;
}
