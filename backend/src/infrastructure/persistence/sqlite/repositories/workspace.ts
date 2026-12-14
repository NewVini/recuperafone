import type * as P from '../../../../ports';
import type { DB } from './util';

const noteRow = (r: any): P.ConversationNote => ({ id: r.id, tenantId: r.tenant_id, conversationId: r.conversation_id, authorId: r.author_id ?? null, authorName: r.author_name, text: r.text, createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) });
const notifRow = (r: any): P.AppNotification => ({ id: r.id, tenantId: r.tenant_id, userId: r.user_id, kind: r.kind, title: r.title, body: r.body, link: r.link, conversationId: r.conversation_id ?? null, count: Number(r.count), readAt: r.read_at == null ? null : Number(r.read_at), createdAt: Number(r.created_at), updatedAt: Number(r.updated_at) });

/** Anotações internas das conversas, notificações por pessoa e o controle do resumo da IA. */
export class SqliteWorkspaceRepository implements P.WorkspaceRepository {
  constructor(private readonly db: DB) {}
  addNote(n: P.ConversationNote) {
    this.db.prepare('INSERT INTO conversation_notes (id, tenant_id, conversation_id, author_id, author_name, text, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)').run(n.id, n.tenantId, n.conversationId, n.authorId, n.authorName, n.text, n.createdAt, n.updatedAt);
  }
  notes(tenantId: string, conversationId: string) { return (this.db.prepare('SELECT * FROM conversation_notes WHERE tenant_id = ? AND conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(tenantId, conversationId) as any[]).map(noteRow); }
  getNote(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM conversation_notes WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? noteRow(r) : null; }
  updateNote(tenantId: string, id: string, text: string, at: number) { this.db.prepare('UPDATE conversation_notes SET text = ?, updated_at = ? WHERE tenant_id = ? AND id = ?').run(text, at, tenantId, id); }
  deleteNote(tenantId: string, id: string) { this.db.prepare('DELETE FROM conversation_notes WHERE tenant_id = ? AND id = ?').run(tenantId, id); }

  addNotification(n: P.AppNotification) {
    this.db.prepare('INSERT INTO notifications (id, tenant_id, user_id, kind, title, body, link, conversation_id, count, read_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(n.id, n.tenantId, n.userId, n.kind, n.title, n.body, n.link, n.conversationId, n.count, n.readAt, n.createdAt, n.updatedAt);
  }
  unreadFor(userId: string, conversationId: string, kind: string) {
    const r = this.db.prepare('SELECT * FROM notifications WHERE user_id = ? AND conversation_id = ? AND kind = ? AND read_at IS NULL ORDER BY updated_at DESC LIMIT 1').get(userId, conversationId, kind);
    return r ? notifRow(r) : null;
  }
  bumpNotification(id: string, patch: { title: string; body: string }, at: number) {
    this.db.prepare('UPDATE notifications SET title = ?, body = ?, count = count + 1, updated_at = ? WHERE id = ?').run(patch.title, patch.body, at, id);
  }
  getNotification(id: string) { const r = this.db.prepare('SELECT * FROM notifications WHERE id = ?').get(id); return r ? notifRow(r) : null; }
  listNotifications(userId: string, limit: number) { return (this.db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?').all(userId, limit) as any[]).map(notifRow); }
  unreadCount(userId: string) { return Number((this.db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(userId) as any).n); }
  markRead(userId: string, at: number, filter: { ids?: string[]; conversationId?: string } = {}) {
    if (filter.conversationId) return Number(this.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND conversation_id = ? AND read_at IS NULL').run(at, userId, filter.conversationId).changes ?? 0);
    if (filter.ids) {
      let n = 0;
      for (const id of filter.ids.slice(0, 200)) n += Number(this.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND id = ? AND read_at IS NULL').run(at, userId, id).changes ?? 0);
      return n;
    }
    return Number(this.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(at, userId).changes ?? 0);
  }
  pruneNotifications(before: number) { return Number(this.db.prepare('DELETE FROM notifications WHERE updated_at < ?').run(before).changes ?? 0); }

  summaryDue(quietBefore: number, minGapMs: number, since: number, limit: number) {
    // conversas com mensagem nova depois do último resumo, paradas há um tempo (não resume no meio da conversa)
    return (this.db.prepare(`SELECT c.tenant_id, c.id FROM conversations c JOIN tenants t ON t.id = c.tenant_id
      WHERE t.status = 'active' AND c.last_message_at >= ? AND c.last_message_at <= ? AND c.last_message_at > COALESCE(c.summary_at, 0) AND COALESCE(c.summary_at, 0) <= ?
      AND (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.direction <> 'system') >= 3
      ORDER BY c.last_message_at DESC LIMIT ?`).all(since, quietBefore, quietBefore - minGapMs, limit) as any[]).map((r) => ({ tenantId: String(r.tenant_id), conversationId: String(r.id) }));
  }
  markSummarized(tenantId: string, conversationId: string, at: number) { this.db.prepare('UPDATE conversations SET summary_at = ? WHERE tenant_id = ? AND id = ?').run(at, tenantId, conversationId); }
}
