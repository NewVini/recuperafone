import type { QueueCondition, QueueStep, ConditionField, ConditionOp, StepAction, CustomerFacts } from './queueRules';
import { FIELD_LABELS, OP_LABELS, ACTION_LABELS, evaluateCondition } from './queueRules';
import { DomainError } from './errors';
import { INTENT_LABELS } from './intent';
import { isAudioCategory, AUDIO_CATEGORIES } from './media';

/**
 * Flow builder de filas e regras: blocos ligados por setas, da esquerda para a direita.
 *   Início → [condições] → Fila → [esperas e ações em sequência]
 * O desenho vira as mesmas filas que o motor já executa (condições SE/E/OU + etapas com horário).
 * Prioridade: entre filas, vale a de cima (como ler a tela de cima para baixo).
 */
export type FlowNodeType = 'start' | 'condition' | 'queue' | 'wait' | 'action';
export interface FlowNode { id: string; type: FlowNodeType; x: number; y: number; data: Record<string, any> }
export interface FlowEdge { id: string; from: string; to: string }
export interface FlowGraph { nodes: FlowNode[]; edges: FlowEdge[] }
export interface FlowIssue { nodeId: string | null; message: string }
export interface CompiledQueue {
  key: string; nodeId: string; name: string; color: string; summary: string; detail: string;
  position: number; active: boolean; marksRecovery: boolean; conditions: QueueCondition[]; steps: QueueStep[];
  /** quando a fila chama uma pessoa: distribui sozinha ou espera alguém da equipe puxar */
  handoff: 'auto' | 'pull';
}

export const FLOW_LIMITS = { nodes: 200, edges: 400 };
export const WAIT_UNITS = { min: 1, h: 60, d: 1440 } as const;
export type WaitUnit = keyof typeof WAIT_UNITS;
export const QUEUE_COLORS = ['var(--act)', 'var(--bl)', 'var(--or)', 'var(--rd)', 'var(--mu)'];

/** Quais blocos podem receber a seta de cada tipo. */
const NEXT: Record<FlowNodeType, FlowNodeType[]> = {
  start: ['condition', 'queue'],
  condition: ['condition', 'queue'],
  queue: ['wait', 'action'],
  wait: ['wait', 'action'],
  action: ['wait', 'action'],
};
const TYPE_LABEL: Record<FlowNodeType, string> = { start: 'Início', condition: 'Condição', queue: 'Fila', wait: 'Espera', action: 'Ação' };

const PROBE: CustomerFacts = { now: 0, totalSpentCents: 0, firstSeenAt: 0, ordersCount: 0, lastCustomerReplyAt: 0, productMentioned: null, tags: [], recoveryStatus: 'none' };

export const queueKeyOf = (nodeId: string) => `f_${nodeId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 24)}`;

/** "1440 min" → "1 dia", "90 min" → "90 min": mesmo formato que o motor entende ("24 h", "2 dias"). */
export function formatWhen(minutes: number): string {
  if (minutes <= 0) return 'Na hora';
  if (minutes % 1440 === 0) return minutes === 1440 ? '1 dia' : `${minutes / 1440} dias`;
  if (minutes % 60 === 0) return `${minutes / 60} h`;
  return `${minutes} min`;
}

export function conditionLabel(c: { field: string; op: string; value?: string }): string {
  if (c.field === 'any') return 'Qualquer cliente';
  if (c.field === 'intent') return INTENT_LABELS[c.value as keyof typeof INTENT_LABELS] ?? `Intenção: ${c.value}`;
  const v = c.op === 'exists' ? '' : ` ${c.value ?? ''}`;
  return `${FIELD_LABELS[c.field as ConditionField] ?? c.field} ${OP_LABELS[c.op as ConditionOp] ?? c.op}${v}`.trim();
}

export function compileFlow(graph: FlowGraph): { queues: CompiledQueue[]; issues: FlowIssue[] } {
  const issues: FlowIssue[] = [];
  const issue = (nodeId: string | null, message: string) => { if (!issues.some((i) => i.nodeId === nodeId && i.message === message)) issues.push({ nodeId, message }); };
  const nodes = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph?.edges) ? graph.edges : [];
  if (nodes.length > FLOW_LIMITS.nodes || edges.length > FLOW_LIMITS.edges) return { queues: [], issues: [{ nodeId: null, message: `Fluxo grande demais (até ${FLOW_LIMITS.nodes} blocos)` }] };

  const byId = new Map<string, FlowNode>();
  for (const n of nodes) {
    if (!n || typeof n.id !== 'string' || !/^[\w-]{1,40}$/.test(n.id) || !(n.type in NEXT)) { issue(null, 'Bloco inválido no fluxo'); continue; }
    if (byId.has(n.id)) { issue(n.id, 'Bloco repetido'); continue; }
    byId.set(n.id, { ...n, data: n.data && typeof n.data === 'object' ? n.data : {} });
  }
  const starts = [...byId.values()].filter((n) => n.type === 'start');
  if (starts.length !== 1) issue(starts[1]?.id ?? null, starts.length ? 'Só pode haver um bloco de início' : 'Falta o bloco de início');

  const out = new Map<string, string[]>();
  const inc = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const e of edges) {
    const a = byId.get(e?.from), b = byId.get(e?.to);
    if (!a || !b) continue; // seta para bloco apagado: ignora
    if (a.id === b.id || seen.has(`${a.id}>${b.id}`)) continue;
    seen.add(`${a.id}>${b.id}`);
    if (!NEXT[a.type].includes(b.type)) { issue(b.id, `${TYPE_LABEL[a.type]} não pode seguir para ${TYPE_LABEL[b.type].toLowerCase()}`); continue; }
    out.set(a.id, [...(out.get(a.id) ?? []), b.id]);
    inc.set(b.id, [...(inc.get(b.id) ?? []), a.id]);
  }

  // ciclos (setas que voltam): o motor não tem como executar
  const state = new Map<string, 1 | 2>();
  const visit = (id: string): boolean => {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    for (const nx of out.get(id) ?? []) if (visit(nx)) { issue(id, 'As setas formam um círculo: o fluxo precisa seguir sempre para a frente'); state.set(id, 2); return true; }
    state.set(id, 2);
    return false;
  };
  for (const id of byId.keys()) visit(id);
  if (issues.length) return { queues: [], issues };

  // conteúdo de cada bloco
  for (const n of byId.values()) {
    const d = n.data;
    if (n.type === 'condition') {
      if (!(d.field in FIELD_LABELS)) { issue(n.id, 'Escolha o que comparar'); continue; }
      if (!(d.op in OP_LABELS)) { issue(n.id, 'Escolha a comparação'); continue; }
      try { evaluateCondition({ join: 'SE', field: d.field, op: d.op, value: String(d.value ?? '') }, PROBE); } catch (e) { issue(n.id, e instanceof DomainError ? e.message : 'Condição inválida'); }
    } else if (n.type === 'queue') {
      const name = String(d.name ?? '').trim();
      if (!name || name.length > 60) issue(n.id, 'Dê um nome à fila (até 60 letras)');
    } else if (n.type === 'wait') {
      const amount = Number(d.amount);
      if (!(String(d.unit) in WAIT_UNITS) || !Number.isInteger(amount) || amount < 1 || amount * WAIT_UNITS[d.unit as WaitUnit] > 60 * 1440) issue(n.id, 'Espera de 1 minuto até 60 dias');
    } else if (n.type === 'action') {
      if (!(d.action in ACTION_LABELS)) issue(n.id, 'Escolha a ação');
      if (d.action === 'send_audio' && !isAudioCategory(d.detail)) issue(n.id, 'Escolha a categoria do áudio');
      if (d.action === 'send_media' && !/^[\w-]{1,60}$/.test(String(d.mediaId ?? ''))) issue(n.id, 'Escolha a mídia da galeria');
      if (String(d.detail ?? '').length > 280) issue(n.id, 'Texto da ação muito longo');
    }
    if ((n.type === 'queue' || n.type === 'wait' || n.type === 'action') && (out.get(n.id)?.length ?? 0) > 1) issue(n.id, 'As etapas seguem em fila: só uma seta saindo deste bloco');
    if ((n.type === 'wait' || n.type === 'action') && (inc.get(n.id)?.length ?? 0) > 1) issue(n.id, 'Cada etapa pertence a uma fila só: só uma seta chegando');
  }
  const queueNodes = [...byId.values()].filter((n) => n.type === 'queue');
  const names = new Map<string, string>();
  for (const q of queueNodes) {
    const k = String(q.data.name ?? '').trim().toLowerCase();
    if (k && names.has(k)) issue(q.id, 'Já existe outra fila com esse nome');
    names.set(k, q.id);
  }

  // caminhos do início até cada fila (só por condições)
  const start = starts[0];
  const paths = new Map<string, string[][]>();
  let budget = 20_000; // caminhos demais (muitas condições cruzadas) travariam o servidor
  const walk = (id: string, conds: string[]) => {
    if (--budget < 0) return;
    for (const nx of out.get(id) ?? []) {
      const n = byId.get(nx)!;
      if (n.type === 'condition') walk(nx, [...conds, nx]);
      else if (n.type === 'queue') {
        const list = paths.get(nx) ?? [];
        if (list.length < 50) list.push(conds);
        paths.set(nx, list);
      }
    }
  };
  if (start) walk(start.id, []);
  if (budget < 0) return { queues: [], issues: [{ nodeId: null, message: 'Fluxo com caminhos demais: simplifique as condições' }] };
  for (const q of queueNodes) if (!paths.has(q.id)) issue(q.id, 'Fila solta: ligue uma seta do início (ou de uma condição) até ela');
  if (issues.length) return { queues: [], issues };

  // de cima para baixo: a primeira fila que bater leva o cliente
  const ordered = [...queueNodes].sort((a, b) => a.y - b.y || a.x - b.x);
  const queues = ordered.map((q, position): CompiledQueue => {
    const ps = paths.get(q.id)!;
    let conditions: QueueCondition[];
    if (ps.some((p) => !p.length)) conditions = [{ join: 'SE', field: 'any', op: 'exists', value: '' }];
    else {
      const uniq = [...new Map(ps.map((p) => [p.join('>'), p])).values()];
      conditions = uniq.flatMap((p, gi) => p.map((cid, i): QueueCondition => {
        const d = byId.get(cid)!.data;
        return { join: i === 0 ? (gi === 0 ? 'SE' : 'OU') : 'E', field: d.field, op: d.op, value: String(d.value ?? '') };
      }));
    }
    const steps: QueueStep[] = [];
    let minutes = 0;
    for (let cur = out.get(q.id)?.[0]; cur; cur = out.get(cur)?.[0]) {
      const n = byId.get(cur)!;
      if (n.type === 'wait') minutes += Number(n.data.amount) * WAIT_UNITS[n.data.unit as WaitUnit];
      else if (n.type === 'action') {
        const action = n.data.action as StepAction;
        const what = String(n.data.label ?? '').trim().slice(0, 60) || (action === 'send_audio' && isAudioCategory(n.data.detail) ? `Áudio: ${AUDIO_CATEGORIES[n.data.detail].label}` : ACTION_LABELS[action]);
        steps.push({ when: formatWhen(minutes), action, what, detail: String(n.data.detail ?? '').trim(), ...(action === 'send_media' ? { media: String(n.data.mediaId) } : {}) });
      }
    }
    const summary = conditions.map((c, i) => `${i ? `${c.join} ` : ''}${conditionLabel(c)}`).join(' ').slice(0, 200);
    const detail = steps.length ? steps.map((s) => `${s.when}: ${s.what}`).join(' → ').slice(0, 300) : 'Sem etapas automáticas';
    const color = QUEUE_COLORS.includes(q.data.color) ? q.data.color : QUEUE_COLORS[position % QUEUE_COLORS.length];
    return { key: queueKeyOf(q.id), nodeId: q.id, name: String(q.data.name).trim(), color, summary, detail, position, active: q.data.active !== false, marksRecovery: !!q.data.marksRecovery, conditions, steps, handoff: q.data.handoff === 'pull' ? 'pull' : 'auto' };
  });
  return { queues, issues: [] };
}

let seq = 0;
const nid = (p: string) => `${p}${(++seq).toString(36)}`;

/** Fluxo vazio: só o início. */
export function emptyFlow(): FlowGraph {
  return { nodes: [{ id: 'start', type: 'start', x: 80, y: 260, data: {} }], edges: [] };
}

/**
 * Fluxo padrão de toda loja (e o "Modelo pronto"): atendimento + recuperação de venda de celular.
 *  1. Recuperação de venda: quer comprar celular E sem responder há 2 h → follow-up, áudio, cupom, equipe
 *  2. Quer comprar celular: a IA atende e a conversa fica marcada como lead quente
 *  3. Assistência técnica: conserto/garantia vai para uma pessoa
 *  4. Atendimento: qualquer outra conversa (até um "oi") fica com a IA
 */
export function flowTemplate(): FlowGraph {
  const n = (id: string, type: FlowNodeType, x: number, y: number, data: Record<string, any> = {}): FlowNode => ({ id, type, x, y, data });
  const nodes = [
    n('start', 'start', 60, 470),
    n('c_buy', 'condition', 330, 330, { field: 'intent', op: 'eq', value: 'comprar_celular' }),
    n('c_sil', 'condition', 610, 100, { field: 'last_customer_reply', op: 'more_than_ago', value: '2 horas' }),
    n('q_rec', 'queue', 890, 100, { name: 'Recuperação de venda', color: 'var(--or)', marksRecovery: true }),
    n('a_f1', 'action', 1180, 100, { action: 'ai_followup', label: 'Follow-up 1', detail: 'Retoma o celular que o cliente queria (modelo, memória, cor) e a dúvida que ficou' }),
    n('w_1', 'wait', 1470, 100, { amount: 1, unit: 'd' }),
    n('a_au', 'action', 1700, 100, { action: 'send_audio', label: 'Áudio de follow-up', detail: 'follow_up' }),
    n('a_f2', 'action', 1990, 100, { action: 'offer_coupon', label: 'Follow-up 2 com condição', detail: 'Até 5% de desconto para fechar hoje' }),
    n('w_2', 'wait', 2280, 100, { amount: 2, unit: 'd' }),
    n('a_ag', 'action', 2510, 100, { action: 'assign_agent', label: 'Equipe assume', detail: 'Uma pessoa faz o último contato' }),
    n('q_buy', 'queue', 890, 400, { name: 'Quer comprar celular', color: 'var(--bl)', marksRecovery: false }),
    n('c_fix', 'condition', 330, 680, { field: 'intent', op: 'eq', value: 'assistencia' }),
    n('q_fix', 'queue', 890, 680, { name: 'Assistência técnica', color: 'var(--rd)', marksRecovery: false }),
    n('a_fix', 'action', 1180, 680, { action: 'assign_agent', label: 'Técnico assume', detail: 'Conserto, garantia ou defeito: uma pessoa atende' }),
    n('q_att', 'queue', 890, 960, { name: 'Atendimento', color: 'var(--act)', marksRecovery: false }),
  ];
  const chain = [['start', 'c_buy'], ['c_buy', 'c_sil'], ['c_sil', 'q_rec'], ['q_rec', 'a_f1'], ['a_f1', 'w_1'], ['w_1', 'a_au'], ['a_au', 'a_f2'], ['a_f2', 'w_2'], ['w_2', 'a_ag'],
    ['c_buy', 'q_buy'], ['start', 'c_fix'], ['c_fix', 'q_fix'], ['q_fix', 'a_fix'], ['start', 'q_att']];
  return { nodes, edges: chain.map(([from, to]) => ({ id: `e_${from}_${to}`, from, to })) };
}

/** Desenha as filas que já existiam (antes do flow builder) para nada se perder. */
export function flowFromQueues(queues: { key: string; name: string; color: string; position: number; active: boolean; marksRecovery: boolean; conditions: QueueCondition[]; steps: QueueStep[] }[], parseWhen: (when: string) => number): FlowGraph {
  const g = emptyFlow();
  const ordered = [...queues].sort((a, b) => a.position - b.position);
  ordered.forEach((q, qi) => {
    const y = 80 + qi * 200;
    const qid = nid('q');
    const groups: QueueCondition[][] = [[]];
    q.conditions.forEach((c, i) => { if (i > 0 && c.join === 'OU') groups.push([]); groups[groups.length - 1].push(c); });
    const depth = Math.max(1, ...groups.map((gr) => gr.length));
    groups.forEach((gr, gi) => {
      let prev = 'start';
      gr.filter((c) => c.field !== 'any').forEach((c, ci) => {
        const id = nid('c');
        g.nodes.push({ id, type: 'condition', x: 330 + ci * 270, y: y + gi * 110, data: { field: c.field, op: c.op, value: c.value } });
        g.edges.push({ id: nid('e'), from: prev, to: id });
        prev = id;
      });
      g.edges.push({ id: nid('e'), from: prev, to: qid });
    });
    const qx = 330 + depth * 270;
    g.nodes.push({ id: qid, type: 'queue', x: qx, y, data: { name: q.name, color: q.color, marksRecovery: q.marksRecovery, active: q.active, ...((q as any).handoff === 'pull' ? { handoff: 'pull' } : {}) } });
    let prev = qid, x = qx, last = 0;
    for (const s of q.steps) {
      let mins = 0;
      try { mins = Math.round(parseWhen(s.when) / 60_000); } catch { mins = last; }
      if (mins > last) {
        const id = nid('w'); x += 250;
        const diff = mins - last;
        const unit: WaitUnit = diff % 1440 === 0 ? 'd' : diff % 60 === 0 ? 'h' : 'min';
        g.nodes.push({ id, type: 'wait', x, y, data: { amount: diff / WAIT_UNITS[unit], unit } });
        g.edges.push({ id: nid('e'), from: prev, to: id }); prev = id; last = mins;
      }
      const id = nid('a'); x += 250;
      g.nodes.push({ id, type: 'action', x, y, data: { action: s.action, label: s.what, detail: s.detail, ...(s.media ? { mediaId: s.media } : {}) } });
      g.edges.push({ id: nid('e'), from: prev, to: id }); prev = id;
    }
  });
  return g;
}
