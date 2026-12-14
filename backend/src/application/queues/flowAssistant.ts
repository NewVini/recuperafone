import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import type { LLMMessage } from '../../ports';
import { FIELD_LABELS, OP_LABELS, ACTION_LABELS } from '../../domain/queueRules';
import { INTENT_LABELS } from '../../domain/intent';
import { AUDIO_CATEGORIES } from '../../domain/media';
import { compileFlow, QUEUE_COLORS, type FlowGraph } from '../../domain/flow';
import { sanitizePlan, graphFromPlan, planFromGraph, keepQueueIds, type FlowPlan } from '../../domain/flowPlan';
import { OPS_BY_FIELD, VALUES_BY_FIELD, currentGraph } from './flow';

/**
 * Assistente do flow builder: a pessoa descreve em português como quer o atendimento ("quem sumir há 2 dias recebe um
 * follow-up...") e a IA do sistema (a mesma chave do Recuperafone, não a da loja) devolve o plano das filas. O desenho
 * é montado e validado aqui com as mesmas regras do editor; nada é salvo: a pessoa confere no desenho e salva.
 */
export const FLOW_AI_EXAMPLES = [
  'Quero um follow-up para quem pediu preço de celular e sumiu: depois de 2 horas a IA retoma a conversa, no outro dia manda um áudio, 2 dias depois oferece um cupom e no fim alguém da equipe liga.',
  'Assistência técnica (conserto, tela, bateria, garantia) vai direto para a equipe; quem pegar primeiro atende.',
  'Clientes que já gastaram mais de R$ 2.000 vão para uma fila VIP atendida por uma pessoa.',
  'Quem não responde há 30 dias recebe uma mensagem de reativação.',
  'Mantém o que já existe e acrescenta uma fila para quem perguntou de acessórios (etiqueta "acessórios").',
];

const MAX_CALLS_PER_HOUR = 30;
const calls = new WeakMap<Deps, Map<string, number[]>>();
function throttle(d: Deps, tenantId: string) {
  let m = calls.get(d);
  if (!m) calls.set(d, (m = new Map()));
  const now = Date.now();
  const list = (m.get(tenantId) ?? []).filter((t) => now - t < 3_600_000);
  if (list.length >= MAX_CALLS_PER_HOUR) throw new DomainError('RATE_LIMITED', 'Muitos pedidos ao assistente nesta hora. Tente de novo daqui a pouco.');
  list.push(now); m.set(tenantId, list);
}

function systemPrompt(store: string, sells: string, current: FlowPlan | null) {
  const fields = Object.entries(FIELD_LABELS).filter(([k]) => k !== 'any')
    .map(([k, label]) => `- ${k} (${label}): operadores ${(OPS_BY_FIELD[k] ?? []).join(', ')}${VALUES_BY_FIELD[k] ? `; valores: ${VALUES_BY_FIELD[k].map(([v, l]) => `${v} (${l})`).join(', ')}` : ''}`).join('\n');
  const ops = Object.entries(OP_LABELS).map(([k, l]) => `${k} = ${l}`).join('; ');
  const actions = Object.entries(ACTION_LABELS).map(([k, l]) => `- ${k}: ${l}`).join('\n');
  const audios = Object.entries(AUDIO_CATEGORIES).map(([k, c]) => `${k} (${c.label})`).join(', ');
  return `[ASSISTENTE_DO_FLUXO]
Você monta o fluxo de atendimento do WhatsApp da loja "${store}"${sells ? ` (vende: ${sells})` : ''} no Recuperafone.
O fluxo é uma lista de FILAS. Cada conversa entra na PRIMEIRA fila (de cima para baixo) cujas condições batem; depois a fila executa as etapas em ordem.
Uma fila sem condições recebe qualquer cliente: deixe-a por último. A IA da loja sempre responde as mensagens; as etapas são o que acontece além disso (follow-up, áudio, cupom, chamar uma pessoa).

Responda SOMENTE com um JSON neste formato:
{"resposta": "explicação curta em português do que você montou ou da pergunta que falta", "fluxo": {"filas": [
  {"nome": "Nome da fila", "cor": "var(--or)", "recuperacao": true, "distribuicao": "auto",
   "quando": [[{"campo": "intent", "op": "eq", "valor": "comprar_celular"}, {"campo": "last_customer_reply", "op": "more_than_ago", "valor": "2 horas"}]],
   "etapas": [{"acao": "ai_followup", "titulo": "Follow-up 1", "detalhe": "o que a IA deve retomar"}, {"espera": {"quantidade": 1, "unidade": "d"}}, {"acao": "send_audio", "detalhe": "follow_up"}]}
]}}
Regras:
- "quando": lista de grupos. Dentro de um grupo vale E; entre grupos vale OU. [] = qualquer cliente.
- Campos e operadores possíveis:
${fields}
  Operadores: ${ops}.
  Durações: "30 min", "2 horas", "1 dia", "7 dias". Dinheiro: "R$ 1.000". Intenções: ${Object.entries(INTENT_LABELS).map(([k, l]) => `${k} (${l})`).join(', ')}.
- Ações das etapas:
${actions}
  send_audio precisa de "detalhe" com uma categoria: ${audios}.
  "titulo" é o nome curto que aparece no bloco; "detalhe" é a instrução (até 280 letras).
- Esperas: "unidade" min, h ou d; de 1 minuto a 60 dias. As etapas acontecem na ordem, somando as esperas.
- "recuperacao": true marca a conversa como "em recuperação de venda" (use em filas de follow-up de quem sumiu).
- "distribuicao": quando a fila chama uma pessoa (assign_agent): "auto" entrega para quem atende a fila com menos conversas; "pull" deixa aguardando e quem puxar primeiro atende.
- Cores: ${QUEUE_COLORS.join(', ')}.
- Nomes de fila únicos, até 60 letras. No máximo 12 filas.
- Para mudar o fluxo atual, devolva o fluxo COMPLETO já com a mudança (o que não for mencionado continua igual).
- Se o pedido não tiver nada a ver com o fluxo de atendimento, responda só "resposta" e "fluxo": null.
- Nada de mensagens em massa para contatos antigos: reativação só para quem conversou com a loja.
${current ? `\nFluxo atual da loja:\n${JSON.stringify(current)}` : '\nA loja ainda não tem fluxo.'}`;
}

/** Tira o JSON da resposta (com ou sem cerca de código). */
function parseJson(text: string): any {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch { /* procura o primeiro objeto */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* inválido */ } }
  return null;
}

export interface FlowAssistantInput { messages: { role: 'user' | 'assistant'; text: string }[]; graph: FlowGraph | null }

/** POST /flow/ai — conversa com o assistente; devolve a explicação e, quando houver, o desenho pronto para conferir. */
export async function askFlowAssistant(d: Deps, actor: Actor, i: FlowAssistantInput) {
  const tenantId = tenantOf(actor);
  const msgs = i.messages.filter((m) => m.text.trim());
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new DomainError('VALIDATION', 'Escreva como você quer o fluxo');
  throttle(d, tenantId);
  const graph = i.graph ?? currentGraph(d, tenantId).graph;
  const current = planFromGraph(graph);
  const store = d.repos.tenants.get(tenantId)?.name ?? 'loja';
  const profile: any = d.repos.ai.getProfile(tenantId) ?? null;
  const system = systemPrompt(store, String(profile?.business?.sells ?? '').slice(0, 200), current && current.queues.length ? current : null);
  const llm = d.llm.platform();
  const history: LLMMessage[] = msgs.map((m) => ({ role: m.role, content: m.text }));

  const ask = async (conv: LLMMessage[]) => {
    const r = await llm.generate({ system, messages: conv, json: true, maxTokens: 8192, temperature: 0.2, timeoutMs: 90_000 });
    return { raw: r.text, parsed: parseJson(r.text) };
  };
  let out: Awaited<ReturnType<typeof ask>>;
  try { out = await ask(history); }
  catch (e) { d.logger.warn('flow assistant failed', { tenantId, err: String(e) }); throw new DomainError('UPSTREAM', 'O assistente não respondeu agora. Tente de novo em instantes.'); }

  const build = (parsed: any) => {
    const raw = parsed?.fluxo ?? parsed?.flow ?? parsed?.plan ?? null;
    if (!raw) return null;
    const plan = sanitizePlan(raw);
    if (!plan.queues.length) return null;
    const g = keepQueueIds(graphFromPlan(plan), graph);
    return { plan, graph: g, ...compileFlow(g) };
  };
  let result = build(out.parsed);
  // o sistema recusou o desenho: uma nova tentativa explicando o motivo
  if (result && result.issues.length) {
    try {
      const retry = await ask([...history, { role: 'assistant', content: out.raw.slice(0, 12_000) }, { role: 'user', content: `O sistema recusou o fluxo: ${result.issues.map((x) => x.message).join('; ')}. Corrija e devolva o JSON completo.` }]);
      const again = build(retry.parsed);
      if (again && again.issues.length <= result.issues.length) { out = retry; result = again; }
    } catch { /* fica com a primeira resposta e os avisos */ }
  }
  const reply = String(out.parsed?.resposta ?? out.parsed?.reply ?? '').trim().slice(0, 1500)
    || (result ? 'Montei o fluxo. Confira no desenho e salve quando estiver bom.' : 'Não consegui montar o fluxo com isso. Conte em poucas frases quem entra em cada fila e o que deve acontecer.');
  audit(d, actor, 'flow.ai', tenantId, { queues: result?.plan.queues.length ?? 0, issues: result?.issues.length ?? 0 });
  if (!result) return { reply, graph: null, issues: [], queues: [] };
  return {
    reply, graph: result.graph, issues: result.issues,
    queues: result.queues.map((q) => ({ name: q.name, summary: q.summary, detail: q.detail, handoff: q.handoff })),
  };
}
