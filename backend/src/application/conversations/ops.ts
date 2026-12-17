import type { Deps } from '../shared';
import { today, audit, type Actor } from '../shared';
import type * as E from '../../domain/entities';
import { transition } from '../../domain/recovery';
import { classify, planSteps, matches, usesTag, type CustomerFacts } from '../../domain/queueRules';
import { ddmm } from '../../domain/time';
import { typingMs } from '../../domain/humanize';
import { activeMembers, attends } from '../team/access';

/** Operações internas reutilizadas por vários casos de uso (não expostas na API). */
export function addMessage(d: Deps, conv: E.Conversation, direction: E.Direction, kind: E.Message['kind'], text: string, meta: Record<string, unknown> = {}, extra: { externalId?: string | null; authorId?: string | null; at?: number; instanceId?: string | null } = {}): E.Message {
  // mensagem de aviso do sistema não é de nenhum chip; as demais herdam o chip corrente da conversa, salvo quando o chamador passar outro
  const instanceId = extra.instanceId !== undefined ? extra.instanceId : (direction === 'system' ? null : (conv.instanceId ?? null));
  const m: E.Message = { id: d.ids.next('m'), tenantId: conv.tenantId, conversationId: conv.id, direction, kind, text, meta, createdAt: extra.at ?? d.clock.now(), externalId: extra.externalId ?? null, authorId: extra.authorId ?? null, instanceId };
  d.repos.conversations.addMessage(m);
  return m;
}

/** Chip da conversa (por onde o cliente falou por último); sem registro, o chip principal da loja. */
export function chipOf(d: Deps, tenantId: string, instanceId?: string | null): E.WhatsAppInstance | null {
  const i = instanceId ? d.repos.instances.get(instanceId) : null;
  return i && i.tenantId === tenantId ? i : d.repos.instances.getByTenant(tenantId);
}

/** Envia texto pelo WhatsApp (pelo chip da conversa) e registra a mensagem de saída. */
export async function sendOutbound(d: Deps, conv: E.Conversation, text: string, by: 'ai' | 'agent', meta: Record<string, unknown> = {}, authorId: string | null = null): Promise<E.Message> {
  const inst = chipOf(d, conv.tenantId, conv.instanceId);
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
    const m = addMessage(d, fresh, by === 'ai' ? 'out_ai' : 'out_agent', meta.followup ? 'followup' : 'text', text, { ...meta, ...(failed ? { failed: true } : {}) }, { externalId, authorId, instanceId: inst?.id ?? null });
    fresh.lastMessageAt = m.createdAt;
    d.repos.conversations.update(fresh);
    // disparo e confirmação de SAIR não são respostas da IA (não entram na conta de atendimentos)
    if (by === 'ai' && !meta.campaign && !meta.optOut) d.repos.stats.bump(conv.tenantId, today(d), { aiAnswered: 1 });
    if (inst) d.repos.instances.upsert({ ...inst, msgsToday: inst.msgsToday + 1 });
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId: conv.tenantId, conversationId: conv.id, messageId: msg.id, by, at: msg.createdAt });
  return msg;
}

export function customerFacts(d: Deps, c: E.Customer, conv: E.Conversation | null): CustomerFacts {
  const prod = conv?.productId ? d.repos.products.get(c.tenantId, conv.productId) : null;
  return { now: d.clock.now(), totalSpentCents: c.totalSpentCents, firstSeenAt: c.firstSeenAt, ordersCount: c.ordersCount, lastCustomerReplyAt: conv?.lastInboundAt ?? c.lastInteractionAt, productMentioned: prod ? { inStock: prod.stock > 0 } : null, tags: [...new Set([...(c.tags ?? []), ...d.repos.tags.namesForCustomer(c.tenantId, c.id)])], recoveryStatus: conv?.recoveryStatus ?? 'none', intents: conv?.intent ? [conv.intent] : [] };
}

/** Coloca a conversa numa fila: registra jornada, cancela etapas antigas e agenda as novas. */
export function enterQueue(d: Deps, conv: E.Conversation, q: E.Queue, opts: { skipImmediateAiReply?: boolean; reason?: string; notice?: string; keepAssignee?: boolean } = {}) {
  const now = d.clock.now();
  d.repos.jobs.cancelForConversation(conv.tenantId, conv.id);
  conv.queueKey = q.key; conv.queueEnteredAt = now;
  const cust = d.repos.customers.get(conv.tenantId, conv.customerId)!;
  cust.queueKey = q.key;
  d.repos.customers.update(cust);
  const label = q.key === 'novos' ? 'Cliente novo' : q.name;
  d.repos.customers.addJourney({ id: d.ids.next('jr'), tenantId: conv.tenantId, customerId: conv.customerId, queueKey: q.key, label, detail: opts.reason ? `${ddmm(now, d.config.tzOffsetMin)} · ${opts.reason.charAt(0).toLowerCase()}${opts.reason.slice(1)}` : '', at: now });
  if (q.marksRecovery && conv.recoveryStatus === 'none') {
    const from = conv.recoveryStatus;
    conv.recoveryStatus = transition(conv.recoveryStatus, 'in_recovery', { everInRecovery: conv.everInRecovery });
    conv.everInRecovery = true; conv.recoveryStartedAt = now;
    cust.segment = 'emrec'; d.repos.customers.update(cust);
    d.repos.stats.bump(conv.tenantId, today(d), { recoveryEntered: 1 });
    addMessage(d, conv, 'system', 'notice', opts.notice ?? (opts.reason ? `${opts.reason} · movida para ${q.name}` : `Movida para ${q.name}`));
    d.events.publish({ type: 'ConversationStatusChanged', tenantId: conv.tenantId, conversationId: conv.id, from, to: 'in_recovery', at: now });
  }
  for (const s of planSteps(q, now, d.config.tzOffsetMin)) {
    if (s.runAt <= now && s.action === 'ai_reply' && opts.skipImmediateAiReply) continue;
    if (s.runAt <= now && s.action === 'assign_agent') {
      // quem já está atendendo continua com a conversa (ex.: a atendente pôs a etiqueta)
      if (!(opts.keepAssignee && conv.assignedTo !== 'ai' && conv.assignedTo !== 'waiting')) assignToAgent(d, conv, null, `Fila ${q.name}`);
      continue;
    }
    d.repos.jobs.insert({ id: d.ids.next('job'), tenantId: conv.tenantId, type: 'queue_step', runAt: s.runAt, payload: { queueKey: q.key, step: s.index, action: s.action, label: s.label, detail: s.detail, ...(s.media ? { media: s.media } : {}) }, status: 'pending', attempts: 0, lastError: null, conversationId: conv.id, createdAt: now });
  }
  d.repos.conversations.update(conv);
}

/** Fila que a etiqueta pede: a primeira (por prioridade) das filas com condição de etiqueta que bate com o cliente. */
export function tagQueueFor(d: Deps, facts: CustomerFacts, tenantId: string): E.Queue | null {
  return d.repos.queues.list(tenantId).filter((q) => q.active && usesTag(q)).sort((a, b) => a.position - b.position).find((q) => matches(q.conditions, facts)) ?? null;
}

/** A fila manda mensagem sozinha? (só "chamar a equipe" não manda) */
export const sendsMessages = (q: E.Queue) => q.steps.some((s) => s.action !== 'assign_agent');

/**
 * Leva a conversa para a fila da etiqueta (a etiqueta é uma escolha de uma pessoa: vale mais que as filas automáticas
 * de silêncio). Quem já está atendendo continua com a conversa; nada é enviado "na hora" além das etapas da própria fila.
 */
export function moveForTag(d: Deps, conv: E.Conversation, q: E.Queue, by?: string) {
  const tag = String(q.conditions.find((c) => c.field === 'tag')?.value ?? '').trim();
  const text = `${by ? `${by} pôs a etiqueta "${tag}"` : `Etiqueta "${tag}"`} · movida para ${q.name}`;
  const noticeByQueue = q.marksRecovery && conv.recoveryStatus === 'none'; // enterQueue escreve o aviso nesse caso
  if (!noticeByQueue) addMessage(d, conv, 'system', 'notice', text);
  enterQueue(d, conv, q, { skipImmediateAiReply: true, keepAssignee: true, reason: `Etiqueta "${tag}"`, notice: text });
}

/** Depois de mexer nas etiquetas: se alguma etiqueta pede outra fila, a conversa vai para ela na hora. */
export function applyTagQueues(d: Deps, conv: E.Conversation, by?: string): E.Queue | null {
  if (conv.closedAt) return null;
  const cust = d.repos.customers.get(conv.tenantId, conv.customerId);
  if (!cust) return null;
  const q = tagQueueFor(d, customerFacts(d, cust, conv), conv.tenantId);
  if (!q || q.key === conv.queueKey) return null;
  moveForTag(d, conv, q, by);
  return q;
}

export function classifyNew(d: Deps, cust: E.Customer, conv: E.Conversation): E.Queue | null {
  return classify(d.repos.queues.list(conv.tenantId), customerFacts(d, cust, conv));
}

/** A intenção apareceu no meio da conversa: leva para a fila que ela pede (as de "sem resposta" ficam para a varredura). */
export function requeueForIntent(d: Deps, conv: E.Conversation, cust: E.Customer, reason: string) {
  const q = classifyNew(d, cust, conv);
  if (q && q.key !== conv.queueKey && !q.conditions.some((x) => x.field === 'last_customer_reply' && x.op === 'more_than_ago')) enterQueue(d, conv, q, { skipImmediateAiReply: true, reason });
}

/**
 * Passa a conversa para uma pessoa (a IA para de responder).
 * - userId dado: vai para essa pessoa;
 * - sem userId: a fila decide. 'auto' entrega a quem atende a fila e o chip e tem menos conversas abertas;
 *   'pull' deixa a conversa aguardando: aparece para todos que atendem a fila e fica com quem puxar primeiro.
 * Sem ninguém da equipe para aquela fila, vai para a dona (como antes).
 */
export function assignToAgent(d: Deps, conv: E.Conversation, userId: string | null, reason: string, actor?: Actor) {
  let target: E.User | null = userId ? d.repos.users.get(userId) : null;
  if (!target) {
    const queue = conv.queueKey ? d.repos.queues.getByKey(conv.tenantId, conv.queueKey) : null;
    const team = activeMembers(d, conv.tenantId);
    const agents = team.filter((u) => u.role === 'agent' && attends(d, u, conv));
    if (queue?.handoff === 'pull' && agents.length) {
      conv.assignedTo = 'waiting';
      d.repos.conversations.update(conv);
      addMessage(d, conv, 'system', 'notice', `Aguardando atendente · ${reason}`);
      d.events.publish({ type: 'ConversationAssigned', tenantId: conv.tenantId, conversationId: conv.id, assignedTo: 'waiting', at: d.clock.now() });
      if (actor) audit(d, actor, 'conversation.assigned', conv.id, { to: 'waiting' });
      return null;
    }
    const pool = agents.length ? agents : team.filter((u) => u.role === 'owner');
    const open = d.repos.conversations.allOpen(conv.tenantId);
    target = pool.sort((a, b) => open.filter((c) => c.assignedTo === a.id).length - open.filter((c) => c.assignedTo === b.id).length)[0] ?? null;
  }
  if (!target || target.tenantId !== conv.tenantId || target.disabledAt) return null;
  conv.assignedTo = target.id;
  d.repos.conversations.update(conv);
  addMessage(d, conv, 'system', 'notice', `Conversa com ${target.name.split(' ')[0]} · ${reason}`);
  d.events.publish({ type: 'ConversationAssigned', tenantId: conv.tenantId, conversationId: conv.id, assignedTo: target.id, at: d.clock.now() });
  if (actor) audit(d, actor, 'conversation.assigned', conv.id, { to: target.id });
  return target;
}
