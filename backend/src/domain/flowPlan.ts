import type { QueueCondition } from './queueRules';
import { FIELD_LABELS, OP_LABELS, ACTION_LABELS } from './queueRules';
import { compileFlow, QUEUE_COLORS, WAIT_UNITS, type FlowGraph, type FlowNode, type FlowEdge, type WaitUnit } from './flow';
import { isAudioCategory } from './media';

/**
 * Plano de fluxo: a forma simples (e fácil de uma IA escrever) de descrever o flow builder. Cada fila diz quando o
 * cliente entra (grupos de condições: E dentro do grupo, OU entre grupos; sem grupos = qualquer cliente) e as etapas
 * em ordem (esperas e ações). O desenho (blocos, setas e posições) é montado aqui, sempre do mesmo jeito.
 */
export interface PlanCondition { field: string; op: string; value: string }
export type PlanStep = { wait: { amount: number; unit: WaitUnit } } | { action: string; label?: string; detail?: string };
export interface PlanQueue { name: string; color?: string; recovery?: boolean; handoff?: 'auto' | 'pull'; active?: boolean; when: PlanCondition[][]; steps: PlanStep[] }
export interface FlowPlan { queues: PlanQueue[] }

export const PLAN_LIMITS = { queues: 12, groups: 4, conditions: 4, steps: 12 };

const str = (v: unknown, max: number) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').trim().slice(0, max);
const pick = (o: any, ...keys: string[]) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };

/** Unidade de espera escrita de qualquer jeito ("horas", "d", "minutos") → min | h | d. */
function unitOf(v: unknown): WaitUnit | null {
  const u = str(v, 20).toLowerCase();
  if (/^(m|min|mins|minuto|minutos)$/.test(u)) return 'min';
  if (/^(h|hr|hrs|hora|horas)$/.test(u)) return 'h';
  if (/^(d|dia|dias)$/.test(u)) return 'd';
  return null;
}

/** Converte o que veio da IA (chaves em português ou inglês, tipos soltos) num plano limpo. Ignora o que não entende. */
export function sanitizePlan(raw: any): FlowPlan {
  const list = Array.isArray(raw?.queues) ? raw.queues : Array.isArray(raw?.filas) ? raw.filas : Array.isArray(raw) ? raw : [];
  const queues: PlanQueue[] = [];
  for (const q of list.slice(0, PLAN_LIMITS.queues)) {
    const name = str(pick(q, 'name', 'nome'), 60);
    if (!name) continue;
    const rawWhen = pick(q, 'when', 'quando', 'condicoes', 'conditions') ?? [];
    // aceita [[c, c], [c]] (grupos) e [c, c] (um grupo só)
    const groups: any[][] = Array.isArray(rawWhen) ? (rawWhen.every((g: any) => Array.isArray(g)) ? rawWhen : [rawWhen]) : [];
    const when: PlanCondition[][] = [];
    for (const g of groups.slice(0, PLAN_LIMITS.groups)) {
      const conds: PlanCondition[] = [];
      for (const c of g.slice(0, PLAN_LIMITS.conditions)) {
        const field = str(pick(c, 'field', 'campo'), 40);
        const op = str(pick(c, 'op', 'operador'), 20);
        if (field === 'any') continue;
        if (!(field in FIELD_LABELS) || !(op in OP_LABELS)) continue;
        conds.push({ field, op, value: str(pick(c, 'value', 'valor'), 60) });
      }
      if (conds.length) when.push(conds);
    }
    const steps: PlanStep[] = [];
    for (const s of (Array.isArray(pick(q, 'steps', 'etapas')) ? pick(q, 'steps', 'etapas') : []).slice(0, PLAN_LIMITS.steps)) {
      const w = pick(s, 'wait', 'espera');
      if (w) {
        const amount = Math.round(Number(pick(w, 'amount', 'quantidade', 'valor')));
        const unit = unitOf(pick(w, 'unit', 'unidade'));
        if (unit && Number.isInteger(amount) && amount >= 1 && amount * WAIT_UNITS[unit] <= 60 * 1440) steps.push({ wait: { amount, unit } });
        continue;
      }
      const action = str(pick(s, 'action', 'acao', 'ação'), 30);
      // mídia da galeria precisa ser escolhida no editor: o assistente não monta essa etapa
      if (!(action in ACTION_LABELS) || action === 'send_media') continue;
      let detail = str(pick(s, 'detail', 'detalhe'), 280);
      if (action === 'send_audio' && !isAudioCategory(detail)) detail = 'follow_up';
      steps.push({ action, label: str(pick(s, 'label', 'titulo', 'título'), 60) || undefined, detail: detail || undefined });
    }
    const color = str(pick(q, 'color', 'cor'), 20);
    const handoff = str(pick(q, 'handoff', 'distribuicao', 'distribuição'), 10);
    queues.push({ name, color: QUEUE_COLORS.includes(color) ? color : undefined, recovery: pick(q, 'recovery', 'recuperacao', 'recuperação') === true, handoff: handoff === 'pull' ? 'pull' : 'auto', active: pick(q, 'active', 'ativa') !== false, when, steps });
  }
  // nomes repetidos viram "Nome (2)" (o editor não aceita duas filas com o mesmo nome)
  const seen = new Map<string, number>();
  for (const q of queues) {
    const k = q.name.toLowerCase();
    const n = (seen.get(k) ?? 0) + 1; seen.set(k, n);
    if (n > 1) q.name = `${q.name.slice(0, 54)} (${n})`;
  }
  return { queues };
}

/** Desenho do plano: início à esquerda, condições em sequência, a fila e as etapas à direita; filas de cima para baixo (prioridade). */
export function graphFromPlan(plan: FlowPlan): FlowGraph {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const edge = (from: string, to: string) => edges.push({ id: `e_${from}_${to}`, from, to });
  const ROW = 210, GROUP = 120, COND_X = 330, COND_W = 280, STEP_W = 270;
  let y = 100;
  const depth = Math.max(0, ...plan.queues.flatMap((q) => q.when.map((g) => g.length)));
  const queueX = COND_X + Math.max(1, depth) * COND_W;
  const blockTop: number[] = [];
  plan.queues.forEach((q, qi) => {
    const groups = q.when.length ? q.when : [[]];
    blockTop.push(y);
    const qid = `q${qi + 1}`;
    groups.forEach((g, gi) => {
      let prev = 'start';
      g.forEach((c, ci) => {
        const id = `c${qi + 1}_${gi + 1}_${ci + 1}`;
        nodes.push({ id, type: 'condition', x: COND_X + ci * COND_W, y: y + gi * GROUP, data: { field: c.field, op: c.op, value: c.value } });
        edge(prev, id); prev = id;
      });
      edge(prev, qid);
    });
    nodes.push({ id: qid, type: 'queue', x: queueX, y, data: { name: q.name, color: q.color ?? QUEUE_COLORS[qi % QUEUE_COLORS.length], marksRecovery: !!q.recovery, ...(q.handoff === 'pull' ? { handoff: 'pull' } : {}), ...(q.active === false ? { active: false } : {}) } });
    let prev = qid, x = queueX;
    q.steps.forEach((s, si) => {
      const id = `s${qi + 1}_${si + 1}`;
      x += STEP_W;
      if ('wait' in s) nodes.push({ id, type: 'wait', x, y, data: { amount: s.wait.amount, unit: s.wait.unit } });
      else nodes.push({ id, type: 'action', x, y, data: { action: s.action, ...(s.label ? { label: s.label } : {}), ...(s.detail ? { detail: s.detail } : {}) } });
      edge(prev, id); prev = id;
    });
    y += Math.max(ROW, groups.length * GROUP + 90);
  });
  const mid = blockTop.length ? Math.round((blockTop[0] + y - ROW) / 2) : 260;
  nodes.unshift({ id: 'start', type: 'start', x: 60, y: Math.max(60, mid), data: {} });
  return { nodes, edges };
}

/** O fluxo atual no mesmo formato (para a IA alterar o que já existe em vez de começar do zero). */
export function planFromGraph(graph: FlowGraph): FlowPlan | null {
  const { queues, issues } = compileFlow(graph);
  if (issues.length) return null;
  const byNode = new Map(graph.nodes.map((n) => [n.id, n]));
  return {
    queues: queues.map((q) => {
      const when: PlanCondition[][] = [];
      for (const c of q.conditions as QueueCondition[]) {
        if (c.field === 'any') continue;
        if (c.join !== 'E' || !when.length) when.push([]);
        when[when.length - 1].push({ field: c.field, op: c.op, value: c.value });
      }
      // etapas lidas do desenho (com as esperas como estão, não somadas)
      const steps: PlanStep[] = [];
      const out = new Map<string, string>();
      for (const e of graph.edges) if (!out.has(e.from)) out.set(e.from, e.to);
      for (let cur = out.get(q.nodeId); cur; cur = out.get(cur)) {
        const n = byNode.get(cur);
        if (!n || (n.type !== 'wait' && n.type !== 'action')) break;
        if (n.type === 'wait') steps.push({ wait: { amount: Number(n.data.amount), unit: n.data.unit } });
        else steps.push({ action: n.data.action, ...(n.data.label ? { label: n.data.label } : {}), ...(n.data.detail ? { detail: n.data.detail } : {}) });
      }
      return { name: q.name, color: q.color, recovery: q.marksRecovery, handoff: q.handoff, ...(q.active ? {} : { active: false }), when, steps };
    }),
  };
}

/**
 * Filas que já existiam com o mesmo nome mantêm o id do bloco (e por isso a mesma chave): as conversas que estão nelas,
 * as etapas agendadas e as filas escolhidas para cada pessoa da equipe continuam valendo depois que a IA refaz o desenho.
 */
export function keepQueueIds(next: FlowGraph, prev: FlowGraph | null): FlowGraph {
  if (!prev) return next;
  const nameOf = (n: FlowNode) => String(n.data?.name ?? '').trim().toLowerCase();
  const old = new Map<string, string>();
  for (const n of prev.nodes) if (n.type === 'queue' && nameOf(n) && !old.has(nameOf(n))) old.set(nameOf(n), n.id);
  const rename = new Map<string, string>();
  const used = new Set<string>();
  for (const n of next.nodes) {
    if (n.type !== 'queue') continue;
    const id = old.get(nameOf(n));
    if (id && !used.has(id)) { rename.set(n.id, id); used.add(id); }
  }
  // um id gerado que coincide com um id reaproveitado ganha outro nome
  const taken = new Set([...next.nodes.map((n) => n.id), ...used]);
  for (const n of next.nodes) {
    if (rename.has(n.id) || !used.has(n.id)) continue;
    let k = 2; while (taken.has(`${n.id}_${k}`)) k++;
    rename.set(n.id, `${n.id}_${k}`); taken.add(`${n.id}_${k}`);
  }
  const r = (id: string) => rename.get(id) ?? id;
  return { nodes: next.nodes.map((n) => ({ ...n, id: r(n.id) })), edges: next.edges.map((e) => ({ id: `e_${r(e.from)}_${r(e.to)}`, from: r(e.from), to: r(e.to) })) };
}
