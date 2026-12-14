import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import type * as E from '../../domain/entities';
import { scopeFor, canSee } from '../team/access';
import { formatIntl, initials } from '../../domain/phone';
import { relativeShort } from '../../domain/time';
import { avatarUrl } from '../whatsapp/avatars';
import { tagDto } from '../conversations/tags';

/**
 * GET /flow/board — o fluxograma como funil (CRM): cada fila ativa vira uma coluna, na ordem de prioridade, com as
 * etapas dela; cada conversa aberta aparece como um card na etapa em que está (quantas etapas já rodaram), com
 * número, resumo da IA, etiquetas e quem está atendendo. A atendente vê só as conversas ao alcance dela.
 */
const CARDS_PER_STAGE = 60;

export function flowBoard(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const now = d.clock.now();
  const scope = scopeFor(d, actor);
  const queues = d.repos.queues.list(tenantId).filter((q) => q.active).sort((a, b) => a.position - b.position);
  const convs = d.repos.conversations.allOpen(tenantId).filter((c) => canSee(scope, c)).sort((a, b) => b.lastMessageAt - a.lastMessageAt);
  const users = new Map(d.repos.users.listByTenant(tenantId).map((u) => [u.id, u]));
  const tags = d.repos.tags.forConversations(tenantId, convs.map((c) => c.id));

  const card = (c: E.Conversation, next: { what: string; at: number } | null) => {
    const cu = d.repos.customers.get(tenantId, c.customerId);
    const who = c.assignedTo === 'ai' ? { kind: 'ai', label: 'IA' } : c.assignedTo === 'waiting' ? { kind: 'waiting', label: 'Aguardando' } : { kind: 'person', label: users.get(c.assignedTo)?.name.split(' ')[0] ?? 'Equipe' };
    return {
      id: c.id, customerId: c.customerId, name: cu?.name ?? 'Cliente', initials: initials(cu?.name ?? '?'), avatar: cu ? avatarUrl(d, cu) : null,
      phone: cu ? formatIntl(cu.phone) : '', summary: c.aiSummary ?? cu?.aiSummaryShort ?? cu?.aiSummary ?? null,
      lastMessage: c.lastInboundText ?? null, time: relativeShort(c.lastMessageAt, now), unread: c.unread,
      tags: (tags.get(c.id) ?? []).map(tagDto), who, mine: c.assignedTo === actor.userId,
      next: next ? { what: next.what, when: next.at <= now ? 'agora' : `em ${relativeShort(now - (next.at - now), now)}` } : null,
      recovery: c.recoveryStatus,
    };
  };

  const placed = new Set<string>();
  const columns = queues.map((q) => {
    const inQueue = convs.filter((c) => c.queueKey === q.key);
    inQueue.forEach((c) => placed.add(c.id));
    // etapa = quantas etapas da fila já rodaram (a próxima pendente diz onde está)
    const stages = [
      { key: 'start', label: q.steps.length ? 'Na fila' : 'Na fila (sem etapas automáticas)', hint: q.steps[0] ? `Próxima: ${q.steps[0].what}` : null },
      ...q.steps.map((s, i) => ({ key: `s${i}`, label: s.what, hint: `${s.when}${q.steps[i + 1] ? ` · depois: ${q.steps[i + 1].what}` : ''}` })),
    ].map((s) => ({ ...s, count: 0, cards: [] as ReturnType<typeof card>[] }));
    for (const c of inQueue) {
      const pending = d.repos.jobs.pendingForConversation(tenantId, c.id).filter((j) => j.type === 'queue_step' && j.payload.queueKey === q.key).sort((a, b) => Number(a.payload.step) - Number(b.payload.step));
      const nextIdx = pending.length ? Number(pending[0].payload.step) : q.steps.length;
      const st = stages[Math.min(nextIdx, stages.length - 1)] ?? stages[0];
      st.count++;
      if (st.cards.length < CARDS_PER_STAGE) st.cards.push(card(c, pending[0] ? { what: String(pending[0].payload.label ?? q.steps[nextIdx]?.what ?? ''), at: pending[0].runAt } : null));
    }
    return { key: q.key, name: q.name, color: q.color, marksRecovery: q.marksRecovery, total: inQueue.length, stages };
  });
  const rest = convs.filter((c) => !placed.has(c.id));
  if (rest.length) {
    columns.push({ key: '', name: 'Sem fila', color: 'var(--mu)', marksRecovery: false, total: rest.length, stages: [{ key: 'start', label: 'Conversas fora das filas', hint: 'Nenhuma condição de fila bateu ainda', count: rest.length, cards: rest.slice(0, CARDS_PER_STAGE).map((c) => card(c, null)) }] });
  }
  return { columns, total: convs.length, updatedAt: now };
}
