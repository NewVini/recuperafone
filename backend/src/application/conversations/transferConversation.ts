import type { Deps, Actor } from '../shared';
import type * as E from '../../domain/entities';
import { tenantOf, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { planSteps } from '../../domain/queueRules';
import { ddmm, hhmm } from '../../domain/time';
import { addMessage, enterQueue } from './ops';
import { requireConversation, activeMembers } from '../team/access';

/** A fila chama uma pessoa assim que a conversa entra nela? (senão a IA segue as etapas) */
export function callsTeamNow(q: E.Queue, now: number, tzOffsetMin: number): boolean {
  return planSteps(q, now, tzOffsetMin).some((s) => s.runAt <= now && s.action === 'assign_agent');
}

const activeQueues = (d: Deps, tenantId: string) => d.repos.queues.list(tenantId).filter((q) => q.active).sort((a, b) => a.position - b.position);
const pendingSteps = (d: Deps, c: E.Conversation) => d.repos.jobs.pendingForConversation(c.tenantId, c.id).filter((j) => j.type === 'queue_step' && j.payload.queueKey === c.queueKey).sort((a, b) => a.runAt - b.runAt);

/** Filas para onde a conversa pode ir, com o que acontece ao chegar (para o menu Transferir). */
export function transferQueues(d: Deps, c: E.Conversation) {
  const now = d.clock.now();
  return activeQueues(d, c.tenantId).map((q) => {
    const team = callsTeamNow(q, now, d.config.tzOffsetMin);
    return {
      key: q.key, name: q.name, color: q.color, current: q.key === c.queueKey,
      hint: team ? (q.handoff === 'pull' ? 'Aguarda a equipe' : 'Vai para a equipe') : q.steps.length ? 'IA segue as etapas' : 'IA atende',
    };
  });
}

/**
 * Fluxo da conversa para a ficha: em que fluxo (fila) ela está, a próxima etapa, os fluxos para onde dá para enviar
 * (com as etapas de cada um) e a linha do tempo dos fluxos por onde o cliente já passou (mais recente primeiro).
 */
export function flowState(d: Deps, c: E.Conversation, can: boolean) {
  const tz = d.config.tzOffsetMin;
  const now = d.clock.now();
  const all = d.repos.queues.list(c.tenantId);
  const byKey = new Map(all.map((q) => [q.key, q]));
  const cur = c.queueKey ? byKey.get(c.queueKey) ?? null : null;
  const pending = pendingSteps(d, c);
  const next = pending[0] ? { label: String(pending[0].payload.label ?? 'Próxima etapa'), when: pending[0].runAt <= now ? 'agora' : `${ddmm(pending[0].runAt, tz)} às ${hhmm(pending[0].runAt, tz)}` } : null;
  const options = can && !c.closedAt ? transferQueues(d, c).map((o) => {
    const q = byKey.get(o.key)!;
    const running = o.current && pending.length > 0;
    const sold = q.marksRecovery && c.recoveryStatus === 'recovered';
    return { ...o, steps: q.steps.map((s) => `${s.when} · ${s.what}`), can: !running && !sold, reason: running ? 'A conversa já está neste fluxo' : sold ? 'A venda desta conversa já foi confirmada' : null };
  }) : [];
  const entries = d.repos.customers.journey(c.tenantId, c.customerId).slice(-30).reverse();
  const journey = entries.map((j, i) => {
    const q = byKey.get(j.queueKey);
    const day = ddmm(j.at, tz);
    const detail = j.detail.startsWith(`${day} · `) ? j.detail.slice(day.length + 3) : j.detail === day ? '' : j.detail;
    return { id: j.id, key: j.queueKey, name: q?.name ?? j.label, color: q?.color ?? (j.queueKey === 'recovered' || j.queueKey === 'sale' ? 'var(--act)' : 'var(--mu)'), when: `${day} às ${hhmm(j.at, tz)}`, detail, current: i === 0 && j.queueKey === c.queueKey };
  });
  return {
    current: cur ? { key: cur.key, name: cur.name, color: cur.color } : null,
    running: pending.length > 0, next, can: can && !c.closedAt, reason: c.closedAt ? 'Conversa encerrada.' : null, options, journey,
  };
}

/**
 * Coloca a conversa numa fila (fluxo) e ela segue as etapas dessa fila desde o começo: as etapas antigas são canceladas,
 * a IA cuida dela, a não ser que a fila chame alguém logo de cara (aí vale a regra da fila: distribui ou fica aguardando).
 * Ninguém recebe mensagem na hora: as etapas seguem os horários da fila, no ritmo humano.
 * Mesma fila: só recomeça se as etapas dela já terminaram.
 */
function moveToQueue(d: Deps, actor: Actor, c: E.Conversation, q: E.Queue, extra: string, how: 'transfer' | 'flow') {
  if (c.closedAt) throw new DomainError('CONFLICT', 'Esta conversa está encerrada.');
  if (q.marksRecovery && c.recoveryStatus === 'recovered') throw new DomainError('CONFLICT', 'A venda desta conversa já foi confirmada.');
  const same = c.queueKey === q.key;
  if (same && pendingSteps(d, c).length) throw new DomainError('CONFLICT', how === 'transfer' ? `A conversa já está na fila ${q.name}` : `A conversa já está no fluxo ${q.name}`);
  const by = actor.name.split(' ')[0];
  const text = `${by} ${how === 'transfer' ? `transferiu a conversa para a fila ${q.name}` : same ? `recomeçou o fluxo ${q.name}` : `enviou a conversa para o fluxo ${q.name}`}${extra ? ` · ${extra}` : ''}`;
  c.assignedTo = 'ai'; c.statusNote = null;
  // recuperação de venda: a conversa passa a ser de compra (o fluxo e o painel contam por intenção)
  if (q.marksRecovery) { if (c.intent !== 'comprar_celular') c.intent = 'comprar_celular'; if (!c.topic) c.topic = 'Celular'; }
  d.repos.conversations.update(c);
  const noticeByQueue = q.marksRecovery && c.recoveryStatus === 'none'; // enterQueue escreve o aviso nesse caso
  if (!noticeByQueue) addMessage(d, c, 'system', 'notice', text);
  enterQueue(d, c, q, { skipImmediateAiReply: true, reason: `${how === 'transfer' ? 'Transferida' : 'Enviada'} por ${by}`, notice: text });
}

function findQueue(d: Deps, tenantId: string, key: string): E.Queue {
  const q = d.repos.queues.getByKey(tenantId, key);
  if (!q || !q.active) throw new DomainError('NOT_FOUND', 'Fila não encontrada');
  return q;
}

/** Atendente mexe no que é dele (ou no que ainda está com a IA/aguardando e ele enxerga); a dona, em qualquer conversa. */
function requireHandler(d: Deps, actor: Actor, id: string): E.Conversation {
  const c = requireConversation(d, actor, id);
  const mine = c.assignedTo === actor.userId || c.assignedTo === 'ai' || c.assignedTo === 'waiting';
  if (actor.role === 'agent' && !mine) throw new DomainError('FORBIDDEN', 'Só quem está atendendo pode transferir esta conversa');
  return c;
}

function result(c: E.Conversation, q: E.Queue | null) {
  return { id: c.id, assignedTo: c.assignedTo, aiActive: c.assignedTo === 'ai', waiting: c.assignedTo === 'waiting', queue: c.queueKey, queueName: q?.name ?? null };
}

/**
 * POST /conversations/:id/transfer {to} — passa a conversa para:
 * - outra pessoa da equipe (id da pessoa);
 * - a IA ('ai') ou "aguardando" ('waiting', qualquer um que atende a fila puxa);
 * - outra fila ('queue:<chave>'): a conversa segue o fluxo dessa fila desde o começo (ver moveToQueue).
 */
export function transferConversation(d: Deps, actor: Actor, id: string, to: string, note?: string) {
  const tenantId = tenantOf(actor);
  const r = d.uow.transaction(() => {
    const c = requireHandler(d, actor, id);
    const extra = String(note ?? '').trim().slice(0, 140);
    const by = actor.name.split(' ')[0];
    if (to.startsWith('queue:')) {
      const q = findQueue(d, tenantId, to.slice('queue:'.length));
      moveToQueue(d, actor, c, q, extra, 'transfer');
      return { c, changed: true, queue: q };
    }
    if (to === 'ai' || to === 'waiting') {
      if (c.assignedTo === to) return { c, changed: false, queue: null };
      c.assignedTo = to; c.statusNote = null;
      d.repos.conversations.update(c);
      addMessage(d, c, 'system', 'notice', `${by} ${to === 'ai' ? 'devolveu a conversa para a IA' : 'deixou a conversa aguardando atendente'}${extra ? ` · ${extra}` : ''}`);
    } else {
      const target = activeMembers(d, tenantId).find((u) => u.id === to);
      if (!target) throw new DomainError('NOT_FOUND', 'Pessoa não encontrada na equipe');
      if (c.assignedTo === target.id) return { c, changed: false, queue: null };
      c.assignedTo = target.id; c.statusNote = null;
      d.repos.conversations.update(c);
      d.repos.jobs.cancelForConversation(tenantId, c.id);
      addMessage(d, c, 'system', 'notice', `${by} transferiu a conversa para ${target.name.split(' ')[0]}${extra ? ` · ${extra}` : ''}`);
    }
    return { c, changed: true, queue: null };
  });
  if (r.changed) {
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: r.c.assignedTo, at: d.clock.now(), by: actor.userId });
    const who = r.c.assignedTo === 'ai' || r.c.assignedTo === 'waiting' ? r.c.assignedTo : 'user';
    audit(d, actor, 'conversation.transfer', id, r.queue ? { to: 'queue', queue: r.queue.key, assigned: who } : { to: who });
  }
  return result(r.c, r.queue);
}

/**
 * POST /conversations/:id/flow {queue, note?} — a ficha escolhe o fluxo (uma das filas criadas em Filas e regras) e a
 * conversa passa a seguir as etapas dele agora. Recomeça o mesmo fluxo se as etapas dele já terminaram.
 */
export function sendToFlow(d: Deps, actor: Actor, id: string, queueKey: string, note?: string) {
  const tenantId = tenantOf(actor);
  const r = d.uow.transaction(() => {
    const c = requireHandler(d, actor, id);
    const q = findQueue(d, tenantId, queueKey);
    moveToQueue(d, actor, c, q, String(note ?? '').trim().slice(0, 140), 'flow');
    return { c, q };
  });
  d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: r.c.assignedTo, at: d.clock.now(), by: actor.userId });
  const who = r.c.assignedTo === 'ai' || r.c.assignedTo === 'waiting' ? r.c.assignedTo : 'user';
  audit(d, actor, 'conversation.flow', id, { queue: r.q.key, assigned: who });
  return { ...result(r.c, r.q), flow: flowState(d, r.c, true) };
}
