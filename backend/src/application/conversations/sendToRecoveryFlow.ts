import type { Deps, Actor } from '../shared';
import type * as E from '../../domain/entities';
import { tenantOf, requireFound, audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { hhmm, ddmm } from '../../domain/time';
import { RECOVERY_LABELS } from '../../domain/recovery';
import { addMessage, enterQueue } from './ops';

/** Fila de recuperação do fluxo: a primeira ativa (por prioridade) que marca "Em recuperação". */
export function recoveryQueueOf(d: Deps, tenantId: string): E.Queue | null {
  return d.repos.queues.list(tenantId).filter((q) => q.active && q.marksRecovery).sort((a, b) => a.position - b.position)[0] ?? null;
}

/** Estado do fluxo de recuperação da conversa, para o botão da ficha. */
export function recoveryFlowState(d: Deps, c: E.Conversation) {
  const q = recoveryQueueOf(d, c.tenantId);
  if (!q) return { queue: null, inFlow: false, next: null, can: false, reason: 'Não há fila de recuperação no fluxo (Filas e regras).' };
  const inFlow = c.queueKey === q.key;
  const pending = inFlow ? d.repos.jobs.pendingForConversation(c.tenantId, c.id).filter((j) => j.type === 'queue_step').sort((a, b) => a.runAt - b.runAt) : [];
  const tz = d.config.tzOffsetMin;
  const now = d.clock.now();
  const next = pending[0] ? { label: String(pending[0].payload.label ?? 'Próxima etapa'), when: pending[0].runAt <= now ? 'agora' : `${ddmm(pending[0].runAt, tz)} às ${hhmm(pending[0].runAt, tz)}` } : null;
  const reason = c.closedAt ? 'Conversa encerrada.' : c.recoveryStatus === 'recovered' ? 'A venda desta conversa já foi confirmada.' : null;
  return { queue: q.name, inFlow: inFlow && pending.length > 0, next, can: !c.closedAt && c.recoveryStatus !== 'recovered' && !(inFlow && pending.length > 0), reason };
}

/**
 * POST /conversations/:id/recovery-flow — envia a conversa para o fluxo de recuperação na hora (botão da ficha), para
 * quando ela não caiu sozinha na fila (ex.: o cliente não citou celular). Agenda as etapas da fila (follow-ups da IA,
 * cupom, chamar a equipe), devolve a conversa para a IA e marca "Em recuperação". É uma conversa por vez, escolhida
 * por uma pessoa: os envios continuam no ritmo humano e respeitam o horário de atendimento.
 */
export function sendToRecoveryFlow(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const now = d.clock.now();
  const who = actor.name.split(' ')[0];
  const r = d.uow.transaction(() => {
    const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
    const q = recoveryQueueOf(d, tenantId);
    if (!q) throw new DomainError('CONFLICT', 'Não há fila de recuperação ativa no fluxo. Crie uma em Filas e regras.');
    if (c.closedAt) throw new DomainError('CONFLICT', 'Esta conversa está encerrada.');
    if (c.recoveryStatus === 'recovered') throw new DomainError('CONFLICT', 'A venda desta conversa já foi confirmada.');
    if (c.queueKey === q.key && d.repos.jobs.pendingForConversation(tenantId, c.id).some((j) => j.type === 'queue_step')) {
      throw new DomainError('CONFLICT', 'A conversa já está no fluxo de recuperação.');
    }
    const from = c.recoveryStatus;
    // os follow-ups são da IA: se uma pessoa estava atendendo, a conversa volta para a IA
    const wasAgent = c.assignedTo !== 'ai';
    if (wasAgent) { c.assignedTo = 'ai'; c.statusNote = null; }
    // recuperação de venda: a conversa passa a ser de compra de celular (o fluxo e o painel contam por intenção)
    if (c.intent !== 'comprar_celular') c.intent = 'comprar_celular';
    if (!c.topic) c.topic = 'Celular';
    const reason = `Enviada por ${who}`;
    const noticeByQueue = q.marksRecovery && c.recoveryStatus === 'none'; // enterQueue já escreve o aviso nesse caso
    enterQueue(d, c, q, { reason });
    if (!noticeByQueue) addMessage(d, c, 'system', 'notice', `${reason} · movida para ${q.name}`);
    audit(d, actor, 'conversation.recovery_flow', id, { queue: q.key, from, wasAgent });
    const fresh = d.repos.conversations.get(tenantId, id)!;
    return { from, to: fresh.recoveryStatus, wasAgent, conv: fresh, queue: q };
  });
  if (r.wasAgent) d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: id, assignedTo: 'ai', at: now });
  d.events.publish({ type: 'ConversationStatusChanged', tenantId, conversationId: id, from: r.from, to: r.to, at: now });
  const flow = recoveryFlowState(d, r.conv);
  return { queue: r.queue.name, recoveryStatus: r.to, recoveryLabel: RECOVERY_LABELS[r.to], steps: r.queue.steps.length, next: flow.next, recoveryFlow: flow };
}
