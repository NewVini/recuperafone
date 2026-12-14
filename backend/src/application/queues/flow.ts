import type { Deps, Actor } from '../shared';
import { tenantOf, audit, monthStart } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError } from '../../domain/errors';
import { FIELD_LABELS, OP_LABELS, ACTION_LABELS, stepDelay } from '../../domain/queueRules';
import { INTENT_LABELS } from '../../domain/intent';
import { AUDIO_CATEGORIES } from '../../domain/media';
import { compileFlow, emptyFlow, flowTemplate, flowFromQueues, conditionLabel, QUEUE_COLORS, type FlowGraph, type CompiledQueue } from '../../domain/flow';

/** Atalhos da paleta: condições prontas que o lojista arrasta para o desenho. */
export const PRESETS = [
  { label: 'Quer comprar celular', field: 'intent', op: 'eq', value: 'comprar_celular' },
  { label: 'Pediu assistência', field: 'intent', op: 'eq', value: 'assistencia' },
  { label: 'Cliente novo', field: 'first_seen', op: 'within_last', value: '1 dia' },
  { label: 'Sem responder há 2 h', field: 'last_customer_reply', op: 'more_than_ago', value: '2 horas' },
  { label: 'Sumiu há 30 dias', field: 'last_customer_reply', op: 'more_than_ago', value: '30 dias' },
  { label: 'Gastou mais de R$ 1.000', field: 'total_spent', op: 'gt', value: 'R$ 1.000' },
  { label: 'Já comprou', field: 'orders', op: 'gt', value: '0' },
  { label: 'Citou produto em estoque', field: 'product_mentioned', op: 'exists', value: 'em estoque' },
];

/** Operadores que fazem sentido para cada campo (o bloco só mostra estes). */
export const OPS_BY_FIELD: Record<string, string[]> = {
  total_spent: ['gt', 'lt', 'eq'], orders: ['gt', 'lt', 'eq'], first_seen: ['within_last', 'more_than_ago'],
  last_customer_reply: ['more_than_ago', 'within_last'], product_mentioned: ['exists'], tag: ['contains'], recovery_status: ['eq'], intent: ['eq'],
};

/** Campos com valores fixos: o bloco mostra uma lista em vez de texto livre. */
export const VALUES_BY_FIELD: Record<string, [string, string][]> = {
  intent: Object.entries(INTENT_LABELS),
  recovery_status: [['none', 'Sem recuperação'], ['in_recovery', 'Em recuperação'], ['recovered', 'Recuperada']],
};

function catalog() {
  const fields = Object.fromEntries(Object.entries(FIELD_LABELS).filter(([k]) => k !== 'any'));
  const audioCategories = Object.entries(AUDIO_CATEGORIES).map(([k, c]) => [k, c.label]);
  return { fields, ops: OP_LABELS, opsByField: OPS_BY_FIELD, valuesByField: VALUES_BY_FIELD, audioCategories, actions: ACTION_LABELS, colors: QUEUE_COLORS, presets: PRESETS };
}

export function currentGraph(d: Deps, tenantId: string): { graph: FlowGraph; updatedAt: number | null } {
  const saved = d.repos.flows.get(tenantId);
  if (saved) return saved;
  // loja que já tinha filas (antes do flow builder): desenha as mesmas filas
  const queues = d.repos.queues.list(tenantId);
  return { graph: queues.length ? flowFromQueues(queues, (w) => stepDelay(w, 0, d.config.tzOffsetMin)) : emptyFlow(), updatedAt: null };
}

function summary(d: Deps, tenantId: string, compiled: CompiledQueue[]) {
  const journeys = d.repos.queues.journeyCounts(tenantId, monthStart(d));
  const open = d.repos.conversations.allOpen(tenantId);
  return compiled.map((q) => ({
    nodeId: q.nodeId, key: q.key, name: q.name, position: q.position + 1, summary: q.summary, detail: q.detail,
    openConversations: open.filter((c) => c.queueKey === q.key).length, enteredThisMonth: journeys[q.key] ?? 0,
  }));
}

/** GET /flow — desenho atual, filas que ele gera (com números) e o catálogo para os blocos. */
export function getFlow(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const { graph, updatedAt } = currentGraph(d, tenantId);
  const { queues, issues } = compileFlow(graph);
  // mídias da galeria para a etapa "Enviar mídia"
  const library = d.repos.media.listLibrary(tenantId).map((i) => ({ id: i.id, name: i.name, kind: i.kind }));
  return { graph, updatedAt, issues, queues: summary(d, tenantId, queues), catalog: { ...catalog(), library } };
}

/**
 * Troca as filas da loja pelas do desenho e guarda o desenho (chamar dentro de uma transação).
 * Conversas que estavam numa fila apagada saem dela e perdem as etapas agendadas (nada é enviado por engano).
 */
function applyFlow(d: Deps, tenantId: string, graph: FlowGraph, compiled: CompiledQueue[], now: number): string[] {
    const existing = d.repos.queues.list(tenantId);
    const keep = new Set(compiled.map((q) => q.key));
    for (const c of compiled) {
      const prev = existing.find((q) => q.key === c.key);
      const q: E.Queue = { id: prev?.id ?? d.ids.next('q'), tenantId, key: c.key, name: c.name, color: c.color, summary: c.summary, position: c.position + 1, active: c.active, marksRecovery: c.marksRecovery, conditions: c.conditions, steps: c.steps, isDefault: false, detail: c.detail, handoff: c.handoff };
      if (prev) d.repos.queues.update(q); else d.repos.queues.insert(q);
    }
    const gone = existing.filter((q) => !keep.has(q.key));
    for (const q of gone) {
      d.repos.queues.delete(tenantId, q.id);
      for (const conv of d.repos.conversations.allOpen(tenantId).filter((c) => c.queueKey === q.key)) {
        d.repos.jobs.cancelForConversation(tenantId, conv.id);
        d.repos.conversations.update({ ...conv, queueKey: null, queueEnteredAt: null });
      }
    }
    d.repos.flows.save(tenantId, graph, now);
    return gone.map((q) => q.name);
}

/** Fluxo padrão (atendimento + recuperação de venda de celular) para loja nova. Chamar dentro da transação do cadastro. */
export function installDefaultFlow(d: Deps, tenantId: string) {
  const graph = flowTemplate();
  const { queues, issues } = compileFlow(graph);
  if (issues.length) throw new DomainError('INTERNAL' as any, 'Fluxo padrão inválido');
  applyFlow(d, tenantId, graph, queues, d.clock.now());
}

/** GET /flow/template — modelo pronto para começar. */
export function getFlowTemplate() {
  return { graph: flowTemplate() };
}

/**
 * PUT /flow — valida o desenho, gera as filas e troca as filas da loja pelas do desenho.
 * Conversas que estavam numa fila apagada saem dela e perdem as etapas agendadas (nada é enviado por engano).
 */
export function saveFlow(d: Deps, actor: Actor, graph: FlowGraph) {
  const tenantId = tenantOf(actor);
  const { queues: compiled, issues } = compileFlow(graph);
  if (issues.length) throw new DomainError('VALIDATION', issues.length === 1 ? issues[0].message : `O fluxo tem ${issues.length} pontos para ajustar`, { issues });
  const now = d.clock.now();
  const removed = d.uow.transaction(() => applyFlow(d, tenantId, graph, compiled, now));
  audit(d, actor, 'flow.save', tenantId, { queues: compiled.map((q) => q.name), removed });
  return { ...getFlow(d, actor), saved: { queues: compiled.length, removed } };
}

export { conditionLabel };
