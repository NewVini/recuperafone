import type * as P from '../../../../ports';
import type * as E from '../../../../domain/entities';
import type { AIProfile } from '../../../../domain/aiProfile';
import type { FlowGraph } from '../../../../domain/flow';
import { j, b, encodeCursor, decodeCursor, likeParam, type DB } from './util';

const prodRow = (r: any): E.Product => ({ id: r.id, tenantId: r.tenant_id, name: r.name, sku: r.sku, priceCents: r.price_cents, stock: r.stock, stockMax: r.stock_max, sold30d: r.sold_30d, active: b(r.active), createdAt: r.created_at, updatedAt: r.updated_at, model: r.model ?? null });
export class SqliteProductRepository implements P.ProductRepository {
  constructor(private db: DB) {}
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM products WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? prodRow(r) : null; }
  getBySku(tenantId: string, sku: string) { const r = this.db.prepare('SELECT * FROM products WHERE tenant_id = ? AND sku = ?').get(tenantId, sku); return r ? prodRow(r) : null; }
  insert(p: E.Product) {
    const pos = ((this.db.prepare('SELECT MAX(position) m FROM products WHERE tenant_id = ?').get(p.tenantId) as any).m ?? 0) + 1;
    this.db.prepare('INSERT INTO products (id,tenant_id,name,sku,price_cents,stock,stock_max,sold_30d,active,created_at,updated_at,position,model) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(p.id, p.tenantId, p.name, p.sku, p.priceCents, p.stock, p.stockMax, p.sold30d, p.active ? 1 : 0, p.createdAt, p.updatedAt, pos, p.model ?? p.name);
  }
  update(p: E.Product) {
    this.db.prepare('UPDATE products SET name=?,sku=?,price_cents=?,stock=?,stock_max=?,sold_30d=?,active=?,updated_at=?,model=? WHERE tenant_id=? AND id=?')
      .run(p.name, p.sku, p.priceCents, p.stock, p.stockMax, p.sold30d, p.active ? 1 : 0, p.updatedAt, p.model ?? p.name, p.tenantId, p.id);
  }
  list(tenantId: string, f: P.ProductFilter) {
    const params: any[] = [tenantId]; let where = 'tenant_id = ? AND active = 1';
    if (f.state === 'low') where += ' AND stock > 0 AND stock <= 5';
    else if (f.state === 'out') where += ' AND stock = 0';
    if (f.q) { const l = likeParam(f.q); where += " AND (name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\')"; params.push(l, l); }
    const agg: any = this.db.prepare("SELECT COUNT(*) total, SUM(CASE WHEN stock > 0 AND stock <= 5 THEN 1 ELSE 0 END) low, SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) out_, COALESCE(SUM(stock),0) units, COUNT(DISTINCT COALESCE(model, name)) models FROM products WHERE tenant_id = ? AND active = 1").get(tenantId);
    const cur = decodeCursor(f.cursor);
    const p2 = [...params]; let w2 = where;
    if (cur) { w2 += ' AND position > ?'; p2.push(Number(cur[0])); }
    const rows = this.db.prepare(`SELECT * FROM products WHERE ${w2} ORDER BY position ASC LIMIT ?`).all(...p2, f.limit + 1) as any[];
    const items = rows.slice(0, f.limit);
    return { items: items.map(prodRow), total: agg.total, low: agg.low ?? 0, out: agg.out_ ?? 0, units: agg.units, models: agg.models, nextCursor: rows.length > f.limit ? encodeCursor([items[items.length - 1].position]) : null };
  }
  all(tenantId: string) { return (this.db.prepare('SELECT * FROM products WHERE tenant_id = ? AND active = 1 ORDER BY position').all(tenantId) as any[]).map(prodRow); }
  decrementIfAvailable(tenantId: string, id: string, qty: number, at: number) {
    const r = this.db.prepare('UPDATE products SET stock = stock - ?, sold_30d = sold_30d + ?, updated_at = ? WHERE tenant_id = ? AND id = ? AND stock >= ?').run(qty, qty, at, tenantId, id, qty);
    return Number(r.changes) === 1;
  }
  addMovement(m: E.StockMovement) {
    this.db.prepare('INSERT INTO stock_movements (id,tenant_id,product_id,delta,reason,ref,balance_after,created_at,user_id) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(m.id, m.tenantId, m.productId, m.delta, m.reason, m.ref, m.balanceAfter, m.createdAt, m.userId);
  }
  saveDraft(tenantId: string, fileName: string, csv: string, at: number) { this.db.prepare('INSERT INTO inventory_drafts (tenant_id,file_name,csv_text,created_at) VALUES (?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET file_name=excluded.file_name, csv_text=excluded.csv_text, created_at=excluded.created_at').run(tenantId, fileName, csv, at); }
  getDraft(tenantId: string) { const r: any = this.db.prepare('SELECT * FROM inventory_drafts WHERE tenant_id = ?').get(tenantId); return r ? { fileName: r.file_name as string, csv: r.csv_text as string, createdAt: r.created_at as number } : null; }
  clearDraft(tenantId: string) { this.db.prepare('DELETE FROM inventory_drafts WHERE tenant_id = ?').run(tenantId); }
  movements(tenantId: string, limit: number, productId?: string) {
    const rows = (productId
      ? this.db.prepare('SELECT * FROM stock_movements WHERE tenant_id = ? AND product_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?').all(tenantId, productId, limit)
      : this.db.prepare('SELECT * FROM stock_movements WHERE tenant_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?').all(tenantId, limit)) as any[];
    return rows.map((r) => ({ id: r.id, tenantId: r.tenant_id, productId: r.product_id, delta: r.delta, reason: r.reason, ref: r.ref, balanceAfter: r.balance_after, createdAt: r.created_at, userId: r.user_id }));
  }
}

const queueRow = (r: any): E.Queue => ({ id: r.id, tenantId: r.tenant_id, key: r.key, name: r.name, color: r.color, summary: r.summary, position: r.position, active: b(r.active), marksRecovery: b(r.marks_recovery), conditions: j(r.conditions_json, []), steps: j(r.steps_json, []), isDefault: b(r.is_default), detail: r.detail ?? null, handoff: r.handoff === 'pull' ? 'pull' : 'auto' });
export class SqliteQueueRepository implements P.QueueRepository {
  constructor(private db: DB) {}
  list(tenantId: string) { return (this.db.prepare('SELECT * FROM queues WHERE tenant_id = ? ORDER BY position').all(tenantId) as any[]).map(queueRow); }
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM queues WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? queueRow(r) : null; }
  getByKey(tenantId: string, key: string) { const r = this.db.prepare('SELECT * FROM queues WHERE tenant_id = ? AND key = ?').get(tenantId, key); return r ? queueRow(r) : null; }
  insert(q: E.Queue) { this.db.prepare('INSERT INTO queues (id,tenant_id,key,name,color,summary,position,active,marks_recovery,conditions_json,steps_json,is_default,detail,handoff) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(q.id, q.tenantId, q.key, q.name, q.color, q.summary, q.position, q.active ? 1 : 0, q.marksRecovery ? 1 : 0, JSON.stringify(q.conditions), JSON.stringify(q.steps), q.isDefault ? 1 : 0, q.detail ?? null, q.handoff === 'pull' ? 'pull' : 'auto'); }
  update(q: E.Queue) { this.db.prepare('UPDATE queues SET name=?,color=?,summary=?,position=?,active=?,marks_recovery=?,conditions_json=?,steps_json=?,detail=?,handoff=? WHERE tenant_id=? AND id=?').run(q.name, q.color, q.summary, q.position, q.active ? 1 : 0, q.marksRecovery ? 1 : 0, JSON.stringify(q.conditions), JSON.stringify(q.steps), q.detail ?? null, q.handoff === 'pull' ? 'pull' : 'auto', q.tenantId, q.id); }
  delete(tenantId: string, id: string) { this.db.prepare('DELETE FROM queues WHERE tenant_id = ? AND id = ?').run(tenantId, id); }
  /** clientes distintos que entraram em cada fila desde `since` (jornada) */
  journeyCounts(tenantId: string, since: number) { const out: Record<string, number> = {}; for (const r of this.db.prepare('SELECT queue_key k, COUNT(DISTINCT customer_id) n FROM queue_journey WHERE tenant_id = ? AND at >= ? GROUP BY queue_key').all(tenantId, since) as any[]) out[r.k] = r.n; return out; }
}

const jobRow = (r: any): E.Job => ({ id: r.id, tenantId: r.tenant_id, type: r.type, runAt: r.run_at, payload: j(r.payload_json, {}), status: r.status, attempts: r.attempts, lastError: r.last_error, conversationId: r.conversation_id, createdAt: r.created_at });
export class SqliteJobRepository implements P.JobRepository {
  constructor(private db: DB) {}
  insert(x: E.Job) { this.db.prepare('INSERT INTO jobs (id,tenant_id,type,run_at,payload_json,status,attempts,last_error,conversation_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(x.id, x.tenantId, x.type, x.runAt, JSON.stringify(x.payload), x.status, x.attempts, x.lastError, x.conversationId, x.createdAt); }
  due(now: number, limit: number) { return (this.db.prepare("SELECT * FROM jobs WHERE status = 'pending' AND run_at <= ? ORDER BY run_at ASC LIMIT ?").all(now, limit) as any[]).map(jobRow); }
  markRunning(id: string) { return Number(this.db.prepare("UPDATE jobs SET status = 'running', attempts = attempts + 1 WHERE id = ? AND status = 'pending'").run(id).changes) === 1; }
  complete(id: string) { this.db.prepare("UPDATE jobs SET status = 'done' WHERE id = ?").run(id); }
  /** volta para a fila em outro horário sem contar como tentativa (ex.: loja fechada) */
  reschedule(id: string, runAt: number) { this.db.prepare("UPDATE jobs SET status = 'pending', run_at = ?, attempts = MAX(0, attempts - 1) WHERE id = ?").run(runAt, id); }
  fail(id: string, err: string, retryAt: number | null) {
    if (retryAt == null) this.db.prepare("UPDATE jobs SET status = 'failed', last_error = ? WHERE id = ?").run(err.slice(0, 500), id);
    else this.db.prepare("UPDATE jobs SET status = 'pending', last_error = ?, run_at = ? WHERE id = ?").run(err.slice(0, 500), retryAt, id);
  }
  cancelForConversation(tenantId: string, conversationId: string) { this.db.prepare("UPDATE jobs SET status = 'canceled' WHERE tenant_id = ? AND conversation_id = ? AND status = 'pending'").run(tenantId, conversationId); }
  pendingForConversation(tenantId: string, conversationId: string) { return (this.db.prepare("SELECT * FROM jobs WHERE tenant_id = ? AND conversation_id = ? AND status = 'pending' ORDER BY run_at").all(tenantId, conversationId) as any[]).map(jobRow); }
}

export class SqliteAIProfileRepository implements P.AIProfileRepository {
  constructor(private db: DB) {}
  getProfile(tenantId: string): AIProfile | null { const r: any = this.db.prepare('SELECT profile_json FROM ai_profiles WHERE tenant_id = ?').get(tenantId); return r ? JSON.parse(r.profile_json) : null; }
  saveProfile(tenantId: string, p: AIProfile, at: number) { this.db.prepare('INSERT INTO ai_profiles (tenant_id, profile_json, updated_at) VALUES (?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET profile_json = excluded.profile_json, updated_at = excluded.updated_at').run(tenantId, JSON.stringify(p), at); }
  getProvider(tenantId: string): E.AIProviderConfig | null {
    const r: any = this.db.prepare('SELECT * FROM ai_providers WHERE tenant_id = ?').get(tenantId);
    return r ? { tenantId: r.tenant_id, provider: r.provider, model: r.model, apiKeyEnc: r.api_key_enc, keyLast4: r.key_last4, temperature: r.temperature, baseUrl: r.base_url, visionProvider: r.vision_provider, visionKeyEnc: r.vision_key_enc, visionKeyLast4: r.vision_key_last4, useOwnKey: !!r.use_own_key } : null;
  }
  saveProvider(c: E.AIProviderConfig) {
    this.db.prepare('INSERT INTO ai_providers (tenant_id,provider,model,api_key_enc,key_last4,temperature,base_url,vision_provider,vision_key_enc,vision_key_last4,use_own_key) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET provider=excluded.provider, model=excluded.model, api_key_enc=excluded.api_key_enc, key_last4=excluded.key_last4, temperature=excluded.temperature, base_url=excluded.base_url, vision_provider=excluded.vision_provider, vision_key_enc=excluded.vision_key_enc, vision_key_last4=excluded.vision_key_last4, use_own_key=excluded.use_own_key')
      .run(c.tenantId, c.provider, c.model, c.apiKeyEnc, c.keyLast4, c.temperature, c.baseUrl, c.visionProvider, c.visionKeyEnc, c.visionKeyLast4, c.useOwnKey ? 1 : 0);
  }
}

export class SqliteSettingsRepository implements P.SettingsRepository {
  constructor(private db: DB) {}
  quickReplies(tenantId: string) { return (this.db.prepare('SELECT * FROM quick_replies WHERE tenant_id = ? ORDER BY rowid').all(tenantId) as any[]).map((r) => ({ id: r.id, tenantId: r.tenant_id, shortcut: r.shortcut, text: r.text })); }
  addQuickReply(q: E.QuickReply) { this.db.prepare('INSERT INTO quick_replies (id,tenant_id,shortcut,text) VALUES (?,?,?,?)').run(q.id, q.tenantId, q.shortcut, q.text); }
  invites(tenantId: string) { return (this.db.prepare('SELECT * FROM invites WHERE tenant_id = ? ORDER BY created_at').all(tenantId) as any[]).map((r) => ({ id: r.id, tenantId: r.tenant_id, email: r.email, role: r.role, createdAt: r.created_at, acceptedAt: r.accepted_at })); }
  acceptInvite(id: string, at: number) { this.db.prepare('UPDATE invites SET accepted_at = COALESCE(accepted_at, ?) WHERE id = ?').run(at, id); }
  addInvite(i: E.Invite) { this.db.prepare('INSERT INTO invites (id,tenant_id,email,role,created_at,accepted_at) VALUES (?,?,?,?,?,?)').run(i.id, i.tenantId, i.email, i.role, i.createdAt, i.acceptedAt); }
}

const STAT_COLS = ['messages', 'conversations', 'engaged', 'recovery_entered', 'sales', 'revenue_cents', 'ai_answered', 'first_response_ms_total', 'first_responses', 'handoffs'] as const;
const camel = (s: string) => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());
export class SqliteStatsRepository implements P.StatsRepository {
  constructor(private db: DB) {}
  bump(tenantId: string, day: string, delta: Record<string, number | undefined>) {
    this.db.prepare('INSERT OR IGNORE INTO daily_stats (tenant_id, day) VALUES (?, ?)').run(tenantId, day);
    const sets: string[] = []; const vals: number[] = [];
    for (const col of STAT_COLS) { const v = delta[camel(col)]; if (v) { sets.push(`${col} = ${col} + ?`); vals.push(v); } }
    if (sets.length) this.db.prepare(`UPDATE daily_stats SET ${sets.join(', ')} WHERE tenant_id = ? AND day = ?`).run(...vals, tenantId, day);
  }
  range(tenantId: string, fromDay: string, toDay: string) {
    return (this.db.prepare('SELECT * FROM daily_stats WHERE tenant_id = ? AND day >= ? AND day <= ? ORDER BY day').all(tenantId, fromDay, toDay) as any[]).map((r) => {
      const o: any = { tenantId: r.tenant_id, day: r.day };
      for (const c of STAT_COLS) o[camel(c)] = r[c];
      return o as E.DailyStats;
    });
  }
  leadSeen(tenantId: string, month: string, h: string) { return !!this.db.prepare('SELECT 1 FROM lead_counts WHERE tenant_id = ? AND month = ? AND phone_hash = ?').get(tenantId, month, h); }
  addLead(tenantId: string, month: string, h: string, at: number) { this.db.prepare('INSERT OR IGNORE INTO lead_counts (tenant_id, month, phone_hash, at) VALUES (?,?,?,?)').run(tenantId, month, h, at); }
  leadCount(tenantId: string, month: string) { return (this.db.prepare('SELECT COUNT(*) c FROM lead_counts WHERE tenant_id = ? AND month = ?').get(tenantId, month) as any).c; }
  platformMetrics(month: string) { const r: any = this.db.prepare('SELECT data_json FROM platform_metrics WHERE month = ?').get(month); return r ? JSON.parse(r.data_json) : null; }
  savePlatformMetrics(month: string, data: Record<string, any>) { this.db.prepare('INSERT INTO platform_metrics (month, data_json) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET data_json = excluded.data_json').run(month, JSON.stringify(data)); }
  deleteLeadsByHash(tenantId: string, h: string) { this.db.prepare('DELETE FROM lead_counts WHERE tenant_id = ? AND phone_hash = ?').run(tenantId, h); }
}

export class SqliteAuditRepository implements P.AuditRepository {
  constructor(private db: DB) {}
  insert(a: E.AuditEntry) { this.db.prepare('INSERT INTO audit_log (id,tenant_id,user_id,actor,action,target,meta_json,ip,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(a.id, a.tenantId, a.userId, a.actor, a.action, a.target, JSON.stringify(a.meta), a.ip, a.createdAt); }
  list(o: { tenantId?: string | null; limit: number }) {
    const rows = (o.tenantId ? this.db.prepare('SELECT * FROM audit_log WHERE tenant_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?').all(o.tenantId, o.limit) : this.db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC, rowid DESC LIMIT ?').all(o.limit)) as any[];
    return rows.map((r) => ({ id: r.id, tenantId: r.tenant_id, userId: r.user_id, actor: r.actor, action: r.action, target: r.target, meta: j(r.meta_json, {}), ip: r.ip, createdAt: r.created_at }));
  }
}

export class SqliteNonceRepository implements P.NonceRepository {
  constructor(private db: DB) {}
  seen(source: string, nonce: string) { return !!this.db.prepare('SELECT 1 FROM webhook_nonces WHERE source = ? AND nonce = ?').get(source, nonce); }
  add(source: string, nonce: string, at: number) { this.db.prepare('INSERT OR IGNORE INTO webhook_nonces (source, nonce, at) VALUES (?,?,?)').run(source, nonce, at); }
  purgeBefore(at: number) { this.db.prepare('DELETE FROM webhook_nonces WHERE at < ?').run(at); }
}
void encodeCursor; void decodeCursor;

export class SqliteFlowRepository implements P.FlowRepository {
  constructor(private db: DB) {}
  get(tenantId: string) {
    const r = this.db.prepare('SELECT graph_json, updated_at FROM flows WHERE tenant_id = ?').get(tenantId) as any;
    return r ? { graph: j(r.graph_json, { nodes: [], edges: [] }), updatedAt: Number(r.updated_at) } : null;
  }
  save(tenantId: string, graph: FlowGraph, at: number) {
    this.db.prepare('INSERT INTO flows (tenant_id, graph_json, updated_at) VALUES (?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET graph_json = excluded.graph_json, updated_at = excluded.updated_at').run(tenantId, JSON.stringify(graph), at);
  }
}
