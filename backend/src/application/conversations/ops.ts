import type { Deps } from '../shared';
import { today, audit, type Actor } from '../shared';
import type * as E from '../../domain/entities';
import { transition } from '../../domain/recovery';
import { classify, planSteps, type CustomerFacts } from '../../domain/queueRules';
import { ddmm } from '../../domain/time';
import { typingMs } from '../../domain/humanize';

/** Operações internas reutilizadas por vários casos de uso (não expostas na API). */
export function addMessage(d: Deps, conv: E.Conversation, direction: E.Direction, kind: E.Message['kind'], text: string, meta: Record<string, unknown> = {}, extra: { externalId?: string | null; authorId?: string | null; at?: number } = {}): E.Message {
  const m: E.Message = { id: d.ids.next('m'), tenantId: conv.tenantId, conversationId: conv.id, direction, kind, text, meta, createdAt: extra.at ?? d.clock.now(), externalId: extra.externalId ?? null, authorId: extra.authorId ?? null };
  d.repos.conversations.addMessage(m);
  return m;
}

/** Envia texto pelo WhatsApp e registra a mensagem de saída. */
export async function sendOutbound(d: Deps, conv: E.Conversation, text: string, by: 'ai' | 'agent', meta: Record<string, unknown> = {}, authorId: string | null = null): Promise<E.Message> {
  const inst = d.repos.instances.getByTenant(conv.tenantId);
  const cust = d.repos.customers.get(conv.tenantId, conv.customerId)!;
  let externalId: string | null = null;
  let failed = false;
  if (inst && inst.status === 'connected') {
    // a IA "digita" num ritmo humano; mensagens do atendente saem na hora (já foram digitadas por uma pessoa)
    const opts = d.config.humanize && by === 'ai' ? { typingMs: typingMs(text) } : undefined;
    try { externalId = (await d.whatsapp.sendText(inst.instanceName, cust.phone, text, opts)).externalId; }
    catch (e) { failed = true; d.logger.error('whatsapp send failed', { tenantId: conv.tenantId, err: String(e) }); }
  } else failed = true;
  const fresh = d.repos.conversations.get(conv.tenantId, conv.id)!;
  const msg = d.uow.transaction(() => {
    const m = addMessage(d, fresh, by === 'ai' ? 'out_ai' : 'out_agent', meta.followup ? 'followup' : 'text', text, { ...meta, ...(failed ? { failed: true } : {}) }, { externalId, authorId });
    fresh.lastMessageAt = m.createdAt;
    d.repos.conversations.update(fresh);
    if (by === 'ai') d.repos.stats.bump(conv.tenantId, today(d), { aiAnswered: 1 });
    if (inst) d.repos.instances.upsert({ ...inst, msgsToday: inst.msgsToday + 1 });
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId: conv.tenantId, conversationId: conv.id, messageId: msg.id, by, at: msg.createdAt });
  return msg;
}

export function customerFacts(d: Deps, c: E.Customer, conv: E.Conversation | null): CustomerFacts {
  const prod = conv?.productId ? d.repos.products.get(c.tenantId, conv.productId) : null;
  return { now: d.clock.now(), totalSpentCents: c.totalSpentCents, firstSeenAt: c.firstSeenAt, ordersCount: c.ordersCount, lastCustomerReplyAt: conv?.lastInboundAt ?? c.lastInteractionAt, productMentioned: prod ? { inStock: prod.stock > 0 } : null, tags: c.tags, recoveryStatus: conv?.recoveryStatus ?? 'none', intents: conv?.intent ? [conv.intent] : [] };
}

/** Coloca a conversa numa fila: registra jornada, cancela etapas antigas e agenda as novas. */
export function enterQueue(d: Deps, conv: E.Conversation, q: E.Queue, opts: { skipImmediateAiReply?: boolean; reason?: string } = {}) {
  const now = d.clock.now();
  d.repos.jobs.cancelForConversation(conv.tenantId, conv.id);
  conv.queueKey = q.key; conv.queueEnteredAt = now;
  const cust = d.repos.customers.get(conv.tenantId, conv.customerId)!;
  cust.queueKey = q.key;
  d.repos.customers.update(cust);
  const label = q.key === 'novos' ? 'Cliente novo' : q.name;
  d.repos.customers.addJourney({ id: d.ids.next('jr'), tenantId: conv.tenantId, customerId: conv.customerId, queueKey: q.key, label, detail: opts.reason ? `${ddmm(now, d.config.tzOffsetMin)} · ${opts.reason.toLowerCase()}` : '', at: now });
  if (q.marksRecovery && conv.recoveryStatus === 'none') {
    const from = conv.recoveryStatus;
    conv.recoveryStatus = transition(conv.recoveryStatus, 'in_recovery', { everInRecovery: conv.everInRecovery });
    conv.everInRecovery = true; conv.recoveryStartedAt = now;
    cust.segment = 'emrec'; d.repos.customers.update(cust);
    d.repos.stats.bump(conv.tenantId, today(d), { recoveryEntered: 1 });
    addMessage(d, conv, 'system', 'notice', opts.reason ? `${opts.reason} · movida para ${q.name}` : `Movida para ${q.name}`);
    d.events.publish({ type: 'ConversationStatusChanged', tenantId: conv.tenantId, conversationId: conv.id, from, to: 'in_recovery', at: now });
  }
  for (const s of planSteps(q, now, d.config.tzOffsetMin)) {
    if (s.runAt <= now && s.action === 'ai_reply' && opts.skipImmediateAiReply) continue;
    if (s.runAt <= now && s.action === 'assign_agent') { assignToAgent(d, conv, null, `Fila ${q.name}`); continue; }
    d.repos.jobs.insert({ id: d.ids.next('job'), tenantId: conv.tenantId, type: 'queue_step', runAt: s.runAt, payload: { queueKey: q.key, step: s.index, action: s.action, label: s.label, detail: s.detail }, status: 'pending', attempts: 0, lastError: null, conversationId: conv.id, createdAt: now });
  }
  d.repos.conversations.update(conv);
}

export function classifyNew(d: Deps, cust: E.Customer, conv: E.Conversation): E.Queue | null {
  return classify(d.repos.queues.list(conv.tenantId), customerFacts(d, cust, conv));
}

/** A intenção apareceu no meio da conversa: leva para a fila que ela pede (as de "sem resposta" ficam para a varredura). */
export function requeueForIntent(d: Deps, conv: E.Conversation, cust: E.Customer, reason: string) {
  const q = classifyNew(d, cust, conv);
  if (q && q.key !== conv.queueKey && !q.conditions.some((x) => x.field === 'last_customer_reply' && x.op === 'more_than_ago')) enterQueue(d, conv, q, { skipImmediateAiReply: true, reason });
}

/** Atribui a um atendente (o com menos conversas abertas) ou a um usuário específico. */
export function assignToAgent(d: Deps, conv: E.Conversation, userId: string | null, reason: string, actor?: Actor) {
  let target: E.User | null = userId ? d.repos.users.get(userId) : null;
  if (!target) {
    const users = d.repos.users.listByTenant(conv.tenantId);
    const agents = users.filter((u) => u.role === 'agent');
    const pool = agents.length ? agents : users.filter((u) => u.role === 'owner');
    const open = d.repos.conversations.allOpen(conv.tenantId);
    target = pool.sort((a, b) => open.filter((c) => c.assignedTo === a.id).length - open.filter((c) => c.assignedTo === b.id).length)[0] ?? null;
  }
  if (!target || target.tenantId !== conv.tenantId) return null;
  conv.assignedTo = target.id;
  d.repos.conversations.update(conv);
  addMessage(d, conv, 'system', 'notice', `Conversa com ${target.name.split(' ')[0]} · ${reason}`);
  d.events.publish({ type: 'ConversationAssigned', tenantId: conv.tenantId, conversationId: conv.id, assignedTo: target.id, at: d.clock.now() });
  if (actor) audit(d, actor, 'conversation.assigned', conv.id, { to: target.id });
  return target;
}
