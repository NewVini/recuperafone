import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import type * as E from '../../domain/entities';
import type { DomainEvent } from '../../domain/events';
import type { AppNotification } from '../../ports';
import { activeMembers, scopeFor, canSee } from '../team/access';
import { relativeShort } from '../../domain/time';

/**
 * Notificações por pessoa: conversa atribuída a mim, conversa aguardando numa fila que eu atendo e mensagem nova do
 * cliente nas conversas que eu vejo. Cada uma vira um item no sininho e um evento só para a pessoa (o painel toca o
 * som e mostra o aviso do Windows). Mensagens seguidas da mesma conversa se juntam num item só.
 *
 * Preferências (Meu perfil → Notificações, em user.prefs.notifications): `atribuida`, `mensagens` (minhas e
 * aguardando), `mensagensIa` (conversas com a IA). Som e aviso do Windows ficam no navegador de cada pessoa.
 */
const pref = (u: E.User, k: string) => (u.prefs?.notifications as Record<string, boolean> | undefined)?.[k] !== false;
const link = (convId: string) => `#/conversas/${convId}`;
const preview = (t: string | null | undefined) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Nova mensagem';

function viewers(d: Deps, c: E.Conversation): E.User[] {
  return activeMembers(d, c.tenantId).filter((u) => canSee(scopeFor(d, { userId: u.id, tenantId: c.tenantId, role: u.role, name: u.name }), c));
}

function push(d: Deps, u: E.User, c: E.Conversation, kind: AppNotification['kind'], title: string, body: string, merge: boolean) {
  const now = d.clock.now();
  const open = d.repos.workspace.unreadFor(u.id, c.id, kind);
  let id: string;
  if (open && merge) { d.repos.workspace.bumpNotification(open.id, { title, body }, now); id = open.id; }
  else if (open) return; // já há um aviso igual sem ler (ex.: a mesma atribuição publicada de novo)
  else {
    id = d.ids.next('ntf');
    d.repos.workspace.addNotification({ id, tenantId: c.tenantId, userId: u.id, kind, title, body, link: link(c.id), conversationId: c.id, count: 1, readAt: null, createdAt: now, updatedAt: now });
  }
  d.events.publish({ type: 'NotificationCreated', tenantId: c.tenantId, userId: u.id, notificationId: id, kind, title, body, link: link(c.id), conversationId: c.id, at: now });
}

export function notifyOnEvent(d: Deps, e: DomainEvent) {
  if (e.type === 'ConversationAssigned') {
    const c = d.repos.conversations.get(e.tenantId, e.conversationId);
    if (!c || c.closedAt) return;
    const cu = d.repos.customers.get(e.tenantId, c.customerId);
    const who = cu?.name ?? 'Cliente';
    const queue = c.queueKey ? d.repos.queues.list(e.tenantId).find((q) => q.key === c.queueKey)?.name : null;
    if (e.assignedTo === 'waiting') {
      for (const u of viewers(d, c)) if (u.id !== e.by && pref(u, 'atribuida')) push(d, u, c, 'waiting', `Conversa aguardando: ${who}`, queue ? `Na fila ${queue} · puxe para atender` : 'Puxe para atender', false);
      return;
    }
    if (e.assignedTo === 'ai' || e.assignedTo === e.by) return; // devolvida para a IA ou a própria pessoa assumiu
    const u = d.repos.users.get(e.assignedTo);
    if (!u || u.tenantId !== e.tenantId || !pref(u, 'atribuida')) return;
    push(d, u, c, 'assigned', `Conversa atribuída a você: ${who}`, [queue ? `Fila ${queue}` : null, c.statusNote].filter(Boolean).join(' · ') || preview(c.lastInboundText), false);
    return;
  }
  if (e.type === 'MessageReceived') {
    const c = d.repos.conversations.get(e.tenantId, e.conversationId);
    if (!c) return;
    const cu = d.repos.customers.get(e.tenantId, c.customerId);
    const title = `Nova mensagem de ${cu?.name ?? 'cliente'}`;
    const body = preview(c.lastInboundText);
    const key = c.assignedTo === 'ai' ? 'mensagensIa' : 'mensagens';
    const targets = c.assignedTo !== 'ai' && c.assignedTo !== 'waiting'
      ? [d.repos.users.get(c.assignedTo)].filter((u): u is E.User => !!u && u.tenantId === e.tenantId)
      : viewers(d, c);
    for (const u of targets) if (pref(u, key)) push(d, u, c, 'message', title, body, true);
  }
}

/** Liga as notificações aos eventos do sistema (uma vez, na subida do app). */
export function startNotifications(d: Deps) {
  return d.events.subscribe((e) => {
    if (e.type !== 'ConversationAssigned' && e.type !== 'MessageReceived') return;
    try { notifyOnEvent(d, e); } catch (err) { d.logger.error('notification failed', { err: String(err) }); }
  });
}

/** GET /notifications — o sininho: as últimas 50, não lidas primeiro na contagem. */
export function listNotifications(d: Deps, actor: Actor) {
  tenantOf(actor);
  const now = d.clock.now();
  const items = d.repos.workspace.listNotifications(actor.userId!, 50).map((n) => ({
    id: n.id, kind: n.kind, title: n.title, body: n.count > 1 ? `${n.body} · ${n.count} mensagens` : n.body, link: n.link, conversationId: n.conversationId,
    unread: n.readAt == null, time: relativeShort(n.updatedAt, now), at: n.updatedAt,
  }));
  return { items, unread: d.repos.workspace.unreadCount(actor.userId!) };
}

/** POST /notifications/read — marca como lidas (todas, algumas ou as de uma conversa). */
export function readNotifications(d: Deps, actor: Actor, f: { ids?: string[]; conversationId?: string }) {
  tenantOf(actor);
  const changed = d.repos.workspace.markRead(actor.userId!, d.clock.now(), f);
  return { ok: true, changed, unread: d.repos.workspace.unreadCount(actor.userId!) };
}
