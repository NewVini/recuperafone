import type * as P from '../../../../ports';
import type * as E from '../../../../domain/entities';
import { j, b, encodeCursor, decodeCursor, likeParam, type DB } from './util';

const custRow = (r: any): E.Customer => ({ id: r.id, tenantId: r.tenant_id, phone: r.phone, name: r.name, email: r.email, city: r.city, tags: j(r.tags_json, []), aiSummary: r.ai_summary, totalSpentCents: r.total_spent_cents, ordersCount: r.orders_count, firstSeenAt: r.first_seen_at, lastInteractionAt: r.last_interaction_at, lastTopic: r.last_topic, segment: r.segment, queueKey: r.queue_key, preferences: r.preferences, seq: r.seq, aiSuggestion: r.ai_suggestion, source: r.source, aiSummaryShort: r.ai_summary_short , waJid: r.wa_jid ?? null, avatarAt: r.avatar_at ?? null, avatarCheckedAt: r.avatar_checked_at ?? null, optOutAt: r.opt_out_at ?? null });

const SEGMENTS: Record<string, string[]> = { rec: ['rec'], comp: ['comp', 'rec'], sem: ['sem', 'emrec'], emrec: ['emrec'] };

export { custRow };
export class SqliteCustomerRepository implements P.CustomerRepository {
  constructor(private db: DB) {}
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM customers WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? custRow(r) : null; }
  getAvatar(tenantId: string, customerId: string) {
    const r = this.db.prepare('SELECT mime, data FROM customer_avatars WHERE tenant_id = ? AND customer_id = ?').get(tenantId, customerId) as any;
    return r ? { mime: String(r.mime), data: new Uint8Array(r.data) } : null;
  }
  /** grava (ou remove, com null) a foto e marca a consulta; não passa pelo update() para não sobrescrever outros campos */
  setAvatar(tenantId: string, customerId: string, avatar: { mime: string; data: Uint8Array } | null, at: number) {
    if (avatar) {
      this.db.prepare('INSERT INTO customer_avatars (customer_id, tenant_id, mime, data, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(customer_id) DO UPDATE SET mime=excluded.mime, data=excluded.data, updated_at=excluded.updated_at').run(customerId, tenantId, avatar.mime, avatar.data, at);
      this.db.prepare('UPDATE customers SET avatar_at = ?, avatar_checked_at = ? WHERE tenant_id = ? AND id = ?').run(at, at, tenantId, customerId);
    } else {
      this.db.prepare('DELETE FROM customer_avatars WHERE tenant_id = ? AND customer_id = ?').run(tenantId, customerId);
      this.db.prepare('UPDATE customers SET avatar_at = NULL, avatar_checked_at = ? WHERE tenant_id = ? AND id = ?').run(at, tenantId, customerId);
    }
  }
  getByPhone(tenantId: string, phone: string) { const r = this.db.prepare('SELECT * FROM customers WHERE tenant_id = ? AND phone = ?').get(tenantId, phone); return r ? custRow(r) : null; }
  insert(c: E.Customer) {
    this.db.prepare('INSERT INTO customers (id,tenant_id,phone,name,email,city,tags_json,ai_summary,total_spent_cents,orders_count,first_seen_at,last_interaction_at,last_topic,segment,queue_key,preferences,seq,ai_suggestion,source,ai_summary_short,wa_jid) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(c.id, c.tenantId, c.phone, c.name, c.email, c.city, JSON.stringify(c.tags), c.aiSummary, c.totalSpentCents, c.ordersCount, c.firstSeenAt, c.lastInteractionAt, c.lastTopic, c.segment, c.queueKey, c.preferences, c.seq, c.aiSuggestion, c.source, c.aiSummaryShort ?? null, c.waJid ?? null);
  }
  setOptOut(tenantId: string, customerId: string, at: number | null) { this.db.prepare('UPDATE customers SET opt_out_at = ? WHERE tenant_id = ? AND id = ?').run(at, tenantId, customerId); }
  update(c: E.Customer) {
    this.db.prepare('UPDATE customers SET name=?,email=?,city=?,tags_json=?,ai_summary=?,total_spent_cents=?,orders_count=?,last_interaction_at=?,last_topic=?,segment=?,queue_key=?,preferences=?,ai_suggestion=?,source=?,ai_summary_short=?,wa_jid=COALESCE(?, wa_jid) WHERE tenant_id=? AND id=?')
      .run(c.name, c.email, c.city, JSON.stringify(c.tags), c.aiSummary, c.totalSpentCents, c.ordersCount, c.lastInteractionAt, c.lastTopic, c.segment, c.queueKey, c.preferences, c.aiSuggestion, c.source, c.aiSummaryShort ?? null, c.waJid ?? null, c.tenantId, c.id);
  }
  delete(tenantId: string, id: string) { this.db.prepare('DELETE FROM customers WHERE tenant_id = ? AND id = ?').run(tenantId, id); }
  list(tenantId: string, f: P.CustomerFilter) {
    const params: any[] = [tenantId]; let where = 'tenant_id = ?';
    const seg = f.segment ? SEGMENTS[f.segment] : null;
    if (seg) { where += ` AND segment IN (${seg.map(() => '?').join(',')})`; params.push(...seg); }
    if (f.q) { const l = likeParam(f.q); const digits = /^[\d\s()+.-]{4,}$/.test(f.q) ? f.q.replace(/\D/g, '') : ''; where += " AND (name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')"; params.push(l, digits ? likeParam(digits) : l); }
    // atendente: só os clientes (leads) das conversas que ele enxerga
    if (f.scope) { const sc = scopeSql(f.scope); where += ` AND EXISTS (SELECT 1 FROM conversations c WHERE c.tenant_id = customers.tenant_id AND c.customer_id = customers.id${sc.sql})`; params.push(...sc.params); }
    const total = (this.db.prepare(`SELECT COUNT(*) c FROM customers WHERE ${where}`).get(...params) as any).c;
    const c = decodeCursor(f.cursor);
    const p2 = [...params]; let w2 = where;
    if (c) { w2 += ' AND seq > ?'; p2.push(Number(c[0])); }
    const rows = this.db.prepare(`SELECT * FROM customers WHERE ${w2} ORDER BY seq ASC LIMIT ?`).all(...p2, f.limit + 1) as any[];
    const items = rows.slice(0, f.limit).map(custRow);
    return { items, total, nextCursor: rows.length > f.limit ? encodeCursor([items[items.length - 1].seq]) : null };
  }
  all(tenantId: string) { return (this.db.prepare('SELECT * FROM customers WHERE tenant_id = ? ORDER BY seq').all(tenantId) as any[]).map(custRow); }
  nextSeq(tenantId: string) { return ((this.db.prepare('SELECT MAX(seq) m FROM customers WHERE tenant_id = ?').get(tenantId) as any).m ?? 0) + 1; }
  addNote(n: E.CustomerNote) { this.db.prepare('INSERT INTO customer_notes (id,tenant_id,customer_id,author_id,author_name,text,created_at) VALUES (?,?,?,?,?,?,?)').run(n.id, n.tenantId, n.customerId, n.authorId, n.authorName, n.text, n.createdAt); }
  notes(tenantId: string, customerId: string) {
    return (this.db.prepare('SELECT * FROM customer_notes WHERE tenant_id = ? AND customer_id = ? ORDER BY created_at DESC').all(tenantId, customerId) as any[])
      .map((r) => ({ id: r.id, tenantId: r.tenant_id, customerId: r.customer_id, authorId: r.author_id, authorName: r.author_name, text: r.text, createdAt: r.created_at }));
  }
  journey(tenantId: string, customerId: string) {
    return (this.db.prepare('SELECT * FROM queue_journey WHERE tenant_id = ? AND customer_id = ? ORDER BY at ASC, rowid ASC').all(tenantId, customerId) as any[])
      .map((r) => ({ id: r.id, tenantId: r.tenant_id, customerId: r.customer_id, queueKey: r.queue_key, label: r.label, detail: r.detail, at: r.at }));
  }
  addJourney(x: E.QueueJourneyEntry) { this.db.prepare('INSERT INTO queue_journey (id,tenant_id,customer_id,queue_key,label,detail,at) VALUES (?,?,?,?,?,?,?)').run(x.id, x.tenantId, x.customerId, x.queueKey, x.label, x.detail, x.at); }
}

const convRow = (r: any): E.Conversation => ({ id: r.id, tenantId: r.tenant_id, customerId: r.customer_id, queueKey: r.queue_key, assignedTo: r.assigned_to, recoveryStatus: r.recovery_status, everInRecovery: b(r.ever_in_recovery), unread: r.unread, lastMessageAt: r.last_message_at, lastInboundAt: r.last_inbound_at, lastInboundText: r.last_inbound_text, closedAt: r.closed_at, productId: r.product_id, createdAt: r.created_at, statusNote: r.status_note, topic: r.topic, outcome: r.outcome, queueEnteredAt: r.queue_entered_at, recoveryStartedAt: r.recovery_started_at, topicShort: r.topic_short ?? null, topicLong: r.topic_long ?? null, aiSummary: r.ai_summary ?? null, importedAt: r.imported_at ?? null, intent: r.intent ?? null, instanceId: r.instance_id ?? null });
/** Filtro do que um atendente enxerga (ver ConversationScope); p = prefixo da tabela ('c.' ou ''). */
function scopeSql(scope: P.ConversationScope | null | undefined, p = 'c.'): { sql: string; params: any[] } {
  if (!scope) return { sql: '', params: [] };
  const params: any[] = [scope.userId];
  let free = `${p}assigned_to IN ('ai','waiting')`;
  if (scope.queues) { free += scope.queues.length ? ` AND ${p}queue_key IN (${scope.queues.map(() => '?').join(',')})` : ' AND 0'; params.push(...scope.queues); }
  if (scope.chips) { free += scope.chips.length ? ` AND ${p}instance_id IN (${scope.chips.map(() => '?').join(',')})` : ' AND 0'; params.push(...scope.chips); }
  return { sql: ` AND (${p}assigned_to = ? OR (${free}))`, params };
}
function assignedSql(a: P.ConversationFilter['assigned'], userId: string | null | undefined, p = 'c.'): { sql: string; params: any[] } {
  if (a === 'me') return { sql: ` AND ${p}assigned_to = ?`, params: [userId ?? ''] };
  if (a === 'ai') return { sql: ` AND ${p}assigned_to = 'ai'`, params: [] };
  if (a === 'waiting') return { sql: ` AND ${p}assigned_to = 'waiting'`, params: [] };
  if (a === 'people') return { sql: ` AND ${p}assigned_to NOT IN ('ai','waiting') AND ${p}assigned_to <> ?`, params: [userId ?? ''] };
  return { sql: '', params: [] };
}
const msgRow = (r: any): E.Message => ({ id: r.id, tenantId: r.tenant_id, conversationId: r.conversation_id, direction: r.direction, kind: r.kind, text: r.text, meta: j(r.meta_json, {}), createdAt: r.created_at, externalId: r.external_id, authorId: r.author_id, instanceId: r.instance_id ?? null });

export class SqliteConversationRepository implements P.ConversationRepository {
  constructor(private db: DB) {}
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM conversations WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? convRow(r) : null; }
  openByCustomer(tenantId: string, customerId: string) { const r = this.db.prepare('SELECT * FROM conversations WHERE tenant_id = ? AND customer_id = ? AND closed_at IS NULL ORDER BY last_message_at DESC LIMIT 1').get(tenantId, customerId); return r ? convRow(r) : null; }
  private nextOrder(tenantId: string) { return ((this.db.prepare('SELECT MAX(list_order) m FROM conversations WHERE tenant_id = ?').get(tenantId) as any).m ?? 0) + 1; }
  insert(c: E.Conversation) {
    this.db.prepare('INSERT INTO conversations (id,tenant_id,customer_id,queue_key,assigned_to,recovery_status,ever_in_recovery,unread,last_message_at,last_inbound_at,last_inbound_text,closed_at,product_id,created_at,status_note,list_order,topic,outcome,queue_entered_at,recovery_started_at,topic_short,topic_long,ai_summary,imported_at,intent,instance_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,COALESCE(?, (SELECT id FROM whatsapp_instances WHERE tenant_id = ? ORDER BY position, rowid LIMIT 1)))')
      .run(c.id, c.tenantId, c.customerId, c.queueKey, c.assignedTo, c.recoveryStatus, c.everInRecovery ? 1 : 0, c.unread, c.lastMessageAt, c.lastInboundAt, c.lastInboundText, c.closedAt, c.productId, c.createdAt, c.statusNote, this.nextOrder(c.tenantId), c.topic, c.outcome, c.queueEnteredAt, c.recoveryStartedAt, c.topicShort ?? null, c.topicLong ?? null, c.aiSummary ?? null, c.importedAt ?? null, c.intent ?? null, c.instanceId ?? null, c.tenantId);
  }
  update(c: E.Conversation) {
    this.db.prepare('UPDATE conversations SET queue_key=?,assigned_to=?,recovery_status=?,ever_in_recovery=?,unread=?,last_message_at=?,last_inbound_at=?,last_inbound_text=?,closed_at=?,product_id=?,status_note=?,topic=?,outcome=?,queue_entered_at=?,recovery_started_at=?,topic_short=?,topic_long=?,ai_summary=?,imported_at=?,intent=?,instance_id=COALESCE(?, instance_id, (SELECT id FROM whatsapp_instances WHERE tenant_id = ? ORDER BY position, rowid LIMIT 1)) WHERE tenant_id=? AND id=?')
      .run(c.queueKey, c.assignedTo, c.recoveryStatus, c.everInRecovery ? 1 : 0, c.unread, c.lastMessageAt, c.lastInboundAt, c.lastInboundText, c.closedAt, c.productId, c.statusNote, c.topic, c.outcome, c.queueEnteredAt, c.recoveryStartedAt, c.topicShort ?? null, c.topicLong ?? null, c.aiSummary ?? null, c.importedAt ?? null, c.intent ?? null, c.instanceId ?? null, c.tenantId, c.tenantId, c.id);
  }
  /** Move a conversa para o topo da lista (nova atividade do cliente). */
  bump(tenantId: string, id: string) { this.db.prepare('UPDATE conversations SET list_order = ? WHERE tenant_id = ? AND id = ?').run(this.nextOrder(tenantId), tenantId, id); }
  list(tenantId: string, f: P.ConversationFilter) {
    const params: any[] = [tenantId]; let where = 'c.tenant_id = ?';
    if (!f.includeClosed) where += ' AND c.closed_at IS NULL';
    if (f.queue) { where += ' AND c.queue_key = ?'; params.push(f.queue); }
    if (f.status) { where += ' AND c.recovery_status = ?'; params.push(f.status); }
    if (f.q) { const l = likeParam(f.q); where += " AND (cu.name LIKE ? ESCAPE '\\' OR cu.phone LIKE ? ESCAPE '\\' OR IFNULL(c.last_inbound_text,'') LIKE ? ESCAPE '\\' OR IFNULL(p.name,'') LIKE ? ESCAPE '\\')"; const d = /^[\d\s()+.-]{4,}$/.test(f.q) ? f.q.replace(/\D/g, '') : ''; params.push(l, d ? likeParam(d) : l, l, l); }
    const sc = scopeSql(f.scope); where += sc.sql; params.push(...sc.params);
    const as = assignedSql(f.assigned, f.userId); where += as.sql; params.push(...as.params);
    const cur = decodeCursor(f.cursor);
    if (cur) { where += ' AND c.list_order < ?'; params.push(Number(cur[0])); }
    const rows = this.db.prepare(`SELECT c.*, cu.name AS customer_name, cu.phone AS customer_phone, cu.avatar_at AS customer_avatar_at, (SELECT m.text FROM messages m WHERE m.conversation_id = c.id AND m.direction <> 'system' AND m.kind <> 'reaction' ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_text, (SELECT m.direction FROM messages m WHERE m.conversation_id = c.id AND m.direction <> 'system' AND m.kind <> 'reaction' ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) AS last_dir FROM conversations c JOIN customers cu ON cu.id = c.customer_id LEFT JOIN products p ON p.id = c.product_id WHERE ${where} ORDER BY c.list_order DESC LIMIT ?`).all(...params, f.limit + 1) as any[];
    const items = rows.slice(0, f.limit).map((r) => ({ ...convRow(r), customerName: r.customer_name, customerPhone: r.customer_phone, customerAvatarAt: r.customer_avatar_at ?? null, lastText: r.last_text ?? null, lastDirection: r.last_dir ?? null, listOrder: r.list_order }));
    return { items, nextCursor: rows.length > f.limit ? encodeCursor([(items[items.length - 1] as any).listOrder]) : null };
  }
  counts(tenantId: string, monthStart: number, scope?: P.ConversationScope | null) {
    const sc = scopeSql(scope, '');
    const rows = this.db.prepare(`SELECT queue_key k, COUNT(*) n FROM conversations WHERE tenant_id = ? AND (closed_at IS NULL OR COALESCE(queue_entered_at, last_message_at) >= ?)${sc.sql} GROUP BY queue_key`).all(tenantId, monthStart, ...sc.params) as any[];
    const out: Record<string, number> = {}; let total = 0;
    for (const r of rows) { out[r.k ?? 'none'] = r.n; total += r.n; }
    out.all = total;
    out.recovered = (this.db.prepare(`SELECT COUNT(*) n FROM conversations WHERE tenant_id = ? AND recovery_status = 'recovered' AND (closed_at IS NULL OR COALESCE(queue_entered_at, last_message_at) >= ?)${sc.sql}`).get(tenantId, monthStart, ...sc.params) as any).n;
    out.in_recovery = (this.db.prepare(`SELECT COUNT(*) n FROM conversations WHERE tenant_id = ? AND recovery_status = 'in_recovery' AND (closed_at IS NULL OR last_message_at >= ?)${sc.sql}`).get(tenantId, monthStart, ...sc.params) as any).n;
    return out;
  }
  assignmentCounts(tenantId: string, userId: string, scope?: P.ConversationScope | null) {
    const sc = scopeSql(scope, '');
    const r = this.db.prepare(`SELECT SUM(assigned_to = ?) me, SUM(assigned_to = 'ai') ai, SUM(assigned_to = 'waiting') waiting, SUM(assigned_to NOT IN ('ai','waiting') AND assigned_to <> ?) people FROM conversations WHERE tenant_id = ? AND closed_at IS NULL${sc.sql}`).get(userId, userId, tenantId, ...sc.params) as any;
    return { me: r?.me ?? 0, ai: r?.ai ?? 0, waiting: r?.waiting ?? 0, people: r?.people ?? 0 };
  }
  byCustomer(tenantId: string, customerId: string) { return (this.db.prepare('SELECT * FROM conversations WHERE tenant_id = ? AND customer_id = ? ORDER BY last_message_at DESC').all(tenantId, customerId) as any[]).map(convRow); }
  deleteByCustomer(tenantId: string, customerId: string) { this.db.prepare('DELETE FROM conversations WHERE tenant_id = ? AND customer_id = ?').run(tenantId, customerId); }
  messages(tenantId: string, conversationId: string) { return (this.db.prepare('SELECT * FROM messages WHERE tenant_id = ? AND conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(tenantId, conversationId) as any[]).map(msgRow); }
  addMessage(m: E.Message) {
    this.db.prepare('INSERT INTO messages (id,tenant_id,conversation_id,direction,kind,text,meta_json,created_at,external_id,author_id,instance_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(m.id, m.tenantId, m.conversationId, m.direction, m.kind, m.text, JSON.stringify(m.meta ?? {}), m.createdAt, m.externalId, m.authorId, m.instanceId ?? null);
  }
  inboundByHour(tenantId: string, from: number, to: number, tzOffsetMin: number) {
    const out = Array(24).fill(0);
    const rows = this.db.prepare("SELECT ((created_at + ?) / 3600000) % 24 AS h, COUNT(*) AS n FROM messages WHERE tenant_id = ? AND direction = 'in' AND created_at BETWEEN ? AND ? GROUP BY h").all(tzOffsetMin * 60_000, tenantId, from, to) as any[];
    for (const r of rows) out[((Number(r.h) % 24) + 24) % 24] += Number(r.n);
    return out;
  }
  getMessage(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM messages WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? msgRow(r) : null; }
  updateMessage(tenantId: string, id: string, patch: { kind?: E.Message['kind']; text?: string; meta?: Record<string, unknown> }) {
    const cur = this.getMessage(tenantId, id);
    if (!cur) return;
    this.db.prepare('UPDATE messages SET kind = ?, text = ?, meta_json = ? WHERE tenant_id = ? AND id = ?')
      .run(patch.kind ?? cur.kind, patch.text ?? cur.text, JSON.stringify(patch.meta ?? cur.meta ?? {}), tenantId, id);
  }
  messageByExternalId(tenantId: string, externalId: string) { const r = this.db.prepare('SELECT * FROM messages WHERE tenant_id = ? AND external_id = ?').get(tenantId, externalId); return r ? msgRow(r) : null; }
  customersAskingFor(tenantId: string, productId: string, since: number) { return (this.db.prepare('SELECT COUNT(DISTINCT customer_id) n FROM conversations WHERE tenant_id = ? AND product_id = ? AND COALESCE(last_inbound_at, last_message_at) >= ?').get(tenantId, productId, since) as any).n as number; }
  silentSince(tenantId: string, since: number, quietBefore: number) { return (this.db.prepare("SELECT COUNT(*) n FROM conversations WHERE tenant_id = ? AND last_message_at >= ? AND COALESCE(last_inbound_at, created_at) <= ? AND recovery_status <> 'recovered'").get(tenantId, since, quietBefore) as any).n as number; }
  allOpen(tenantId: string) { return (this.db.prepare('SELECT * FROM conversations WHERE tenant_id = ? AND closed_at IS NULL').all(tenantId) as any[]).map(convRow); }
}

const saleRow = (r: any): E.Sale => ({ id: r.id, tenantId: r.tenant_id, customerId: r.customer_id, conversationId: r.conversation_id, amountCents: r.amount_cents, items: j(r.items_json, []), origin: r.origin, recovered: b(r.recovered), fromQueue: r.from_queue, recoveryMs: r.recovery_ms, agentName: r.agent_name, createdAt: r.created_at, paymentMethod: r.payment_method });
export class SqliteSaleRepository implements P.SaleRepository {
  constructor(private db: DB) {}
  range(tenantId: string, from: number, to: number) {
    return (this.db.prepare('SELECT s.*, c.name AS customer_name FROM sales s JOIN customers c ON c.id = s.customer_id WHERE s.tenant_id = ? AND s.created_at BETWEEN ? AND ? ORDER BY s.created_at DESC').all(tenantId, from, to) as any[]).map((r) => ({ ...saleRow(r), customerName: r.customer_name }));
  }
  insert(s: E.Sale) {
    this.db.prepare('INSERT INTO sales (id,tenant_id,customer_id,conversation_id,amount_cents,items_json,origin,recovered,from_queue,recovery_ms,agent_name,created_at,payment_method) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(s.id, s.tenantId, s.customerId, s.conversationId, s.amountCents, JSON.stringify(s.items), s.origin, s.recovered ? 1 : 0, s.fromQueue, s.recoveryMs, s.agentName, s.createdAt, s.paymentMethod);
  }
  recoveredCustomersSince(tenantId: string, since: number) { return (this.db.prepare('SELECT COUNT(DISTINCT customer_id) n FROM sales WHERE tenant_id = ? AND recovered = 1 AND created_at >= ?').get(tenantId, since) as any).n as number; }
  listRecovered(tenantId: string, limit: number) {
    return (this.db.prepare('SELECT s.*, c.name AS customer_name FROM sales s JOIN customers c ON c.id = s.customer_id WHERE s.tenant_id = ? AND s.recovered = 1 ORDER BY s.created_at DESC, s.rowid DESC LIMIT ?').all(tenantId, limit) as any[])
      .map((r) => ({ ...saleRow(r), customerName: r.customer_name }));
  }
  byCustomer(tenantId: string, customerId: string) { return (this.db.prepare('SELECT * FROM sales WHERE tenant_id = ? AND customer_id = ? ORDER BY created_at DESC').all(tenantId, customerId) as any[]).map(saleRow); }
  byConversation(tenantId: string, conversationId: string) { return (this.db.prepare('SELECT * FROM sales WHERE tenant_id = ? AND conversation_id = ? ORDER BY created_at DESC').all(tenantId, conversationId) as any[]).map(saleRow); }
  deleteByCustomer(tenantId: string, customerId: string) { this.db.prepare('DELETE FROM sales WHERE tenant_id = ? AND customer_id = ?').run(tenantId, customerId); }
}
