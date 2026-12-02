import type * as P from '../../../../ports';
import type { DB } from '../db';

const ev = (r: any): P.SecurityEvent => ({ id: r.id, at: Number(r.at), type: r.type, severity: r.severity, ip: r.ip ?? null, userId: r.user_id ?? null, email: r.email ?? null, path: r.path ?? null, detail: JSON.parse(r.detail_json || '{}') });
const rule = (r: any): P.IpRule => ({ id: r.id, cidr: r.cidr, action: r.action, scope: r.scope, reason: r.reason ?? null, source: r.source, createdBy: r.created_by ?? null, createdAt: Number(r.created_at), expiresAt: r.expires_at == null ? null : Number(r.expires_at), hits: Number(r.hits), lastHitAt: r.last_hit_at == null ? null : Number(r.last_hit_at) });

export class SqliteSecurityRepository implements P.SecurityRepository {
  constructor(private db: DB) {}
  // ---------- eventos ----------
  addEvent(e: P.SecurityEvent) {
    this.db.prepare('INSERT INTO security_events (id, at, type, severity, ip, user_id, email, path, detail_json) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(e.id, e.at, e.type, e.severity, e.ip, e.userId, e.email, e.path, JSON.stringify(e.detail ?? {}));
  }
  listEvents(f: P.SecurityEventFilter) {
    const w: string[] = []; const a: any[] = [];
    if (f.type) { w.push('type = ?'); a.push(f.type); }
    if (f.severity) { w.push('severity = ?'); a.push(f.severity); }
    if (f.minSeverity) { w.push(`severity IN (${f.minSeverity.map(() => '?').join(',')})`); a.push(...f.minSeverity); }
    if (f.ip) { w.push('ip = ?'); a.push(f.ip); }
    if (f.since) { w.push('at >= ?'); a.push(f.since); }
    if (f.before) { w.push('at < ?'); a.push(f.before); }
    if (f.q) { w.push('(email LIKE ? OR path LIKE ? OR ip LIKE ? OR detail_json LIKE ?)'); const q = `%${f.q}%`; a.push(q, q, q, q); }
    const sql = `SELECT * FROM security_events ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY at DESC, id DESC LIMIT ?`;
    return (this.db.prepare(sql).all(...a, f.limit) as any[]).map(ev);
  }
  countByType(since: number) { return (this.db.prepare('SELECT type, COUNT(*) n FROM security_events WHERE at >= ? GROUP BY type').all(since) as any[]).map((r) => ({ type: String(r.type), n: Number(r.n) })); }
  countBySeverity(since: number) { return (this.db.prepare('SELECT severity, COUNT(*) n FROM security_events WHERE at >= ? GROUP BY severity').all(since) as any[]).map((r) => ({ severity: String(r.severity), n: Number(r.n) })); }
  perHour(since: number, types: string[]) {
    return (this.db.prepare(`SELECT CAST(at / 3600000 AS INTEGER) h, COUNT(*) n FROM security_events WHERE at >= ? AND type IN (${types.map(() => '?').join(',')}) GROUP BY h`).all(since, ...types) as any[])
      .map((r) => ({ hour: Number(r.h), n: Number(r.n) }));
  }
  topIps(since: number, types: string[], limit: number) {
    return (this.db.prepare(`SELECT ip, COUNT(*) n, MAX(at) last FROM security_events WHERE at >= ? AND ip IS NOT NULL AND type IN (${types.map(() => '?').join(',')}) GROUP BY ip ORDER BY n DESC LIMIT ?`).all(since, ...types, limit) as any[])
      .map((r) => ({ ip: String(r.ip), n: Number(r.n), last: Number(r.last) }));
  }
  pruneEvents(before: number) { return Number(this.db.prepare('DELETE FROM security_events WHERE at < ?').run(before).changes); }
  // ---------- firewall ----------
  listRules() { return (this.db.prepare('SELECT * FROM ip_rules ORDER BY created_at DESC').all() as any[]).map(rule); }
  getRule(id: string) { const r = this.db.prepare('SELECT * FROM ip_rules WHERE id = ?').get(id); return r ? rule(r) : null; }
  addRule(r: P.IpRule) {
    this.db.prepare('INSERT INTO ip_rules (id, cidr, action, scope, reason, source, created_by, created_at, expires_at, hits, last_hit_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(r.id, r.cidr, r.action, r.scope, r.reason, r.source, r.createdBy, r.createdAt, r.expiresAt, r.hits, r.lastHitAt);
  }
  deleteRule(id: string) { this.db.prepare('DELETE FROM ip_rules WHERE id = ?').run(id); }
  deleteExpiredRules(now: number) { return Number(this.db.prepare('DELETE FROM ip_rules WHERE expires_at IS NOT NULL AND expires_at <= ?').run(now).changes); }
  addRuleHits(id: string, n: number, at: number) { this.db.prepare('UPDATE ip_rules SET hits = hits + ?, last_hit_at = ? WHERE id = ?').run(n, at, id); }
  // ---------- 2FA ----------
  getMfa(userId: string) {
    const r = this.db.prepare('SELECT * FROM user_mfa WHERE user_id = ?').get(userId) as any;
    return r ? { userId: r.user_id, secretEnc: r.secret_enc, enabledAt: r.enabled_at == null ? null : Number(r.enabled_at), recovery: JSON.parse(r.recovery_json || '[]'), lastStep: Number(r.last_step), createdAt: Number(r.created_at) } : null;
  }
  saveMfa(m: P.MfaRecord) {
    this.db.prepare(`INSERT INTO user_mfa (user_id, secret_enc, enabled_at, recovery_json, last_step, created_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET secret_enc = excluded.secret_enc, enabled_at = excluded.enabled_at, recovery_json = excluded.recovery_json, last_step = excluded.last_step`)
      .run(m.userId, m.secretEnc, m.enabledAt, JSON.stringify(m.recovery), m.lastStep, m.createdAt);
  }
  deleteMfa(userId: string) { this.db.prepare('DELETE FROM user_mfa WHERE user_id = ?').run(userId); }
  mfaEnabledUserIds() { return new Set((this.db.prepare('SELECT user_id FROM user_mfa WHERE enabled_at IS NOT NULL').all() as any[]).map((r) => String(r.user_id))); }
  // ---------- sessões ----------
  tagSession(tokenHash: string, ip: string | null, userAgent: string | null, mfa: boolean) {
    this.db.prepare('UPDATE sessions SET ip = ?, user_agent = ?, mfa = ? WHERE token_hash = ?').run(ip, userAgent ? userAgent.slice(0, 300) : null, mfa ? 1 : 0, tokenHash);
  }
  activeSessions(now: number, opts: { role?: string; userId?: string; limit: number }) {
    const w = ['s.revoked_at IS NULL', 's.expires_at > ?']; const a: any[] = [now];
    if (opts.role) { w.push('u.role = ?'); a.push(opts.role); }
    if (opts.userId) { w.push('u.id = ?'); a.push(opts.userId); }
    return (this.db.prepare(`SELECT s.id, s.user_id, s.family, s.created_at, s.expires_at, s.ip, s.user_agent, s.mfa, u.name, u.email, u.role, u.tenant_id
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE ${w.join(' AND ')} ORDER BY s.created_at DESC LIMIT ?`).all(...a, opts.limit) as any[])
      .map((r) => ({ id: String(r.id), userId: String(r.user_id), family: String(r.family), createdAt: Number(r.created_at), expiresAt: Number(r.expires_at), ip: r.ip ?? null, userAgent: r.user_agent ?? null, mfa: !!r.mfa, name: String(r.name), email: String(r.email), role: String(r.role), tenantId: r.tenant_id ?? null }));
  }
  sessionMeta(id: string) { const r = this.db.prepare('SELECT ip, user_agent, mfa FROM sessions WHERE id = ?').get(id) as any; return r ? { ip: r.ip ?? null, userAgent: r.user_agent ?? null, mfa: !!r.mfa } : null; }
  sessionById(id: string) { const r = this.db.prepare('SELECT id, user_id, family FROM sessions WHERE id = ?').get(id) as any; return r ? { id: String(r.id), userId: String(r.user_id), family: String(r.family) } : null; }
  revokeAllSessions(at: number, role?: string) {
    if (role) return Number(this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE revoked_at IS NULL AND user_id IN (SELECT id FROM users WHERE role = ?)').run(at, role).changes);
    return Number(this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE revoked_at IS NULL').run(at).changes);
  }
  // ---------- manutenção do banco (painel de infraestrutura) ----------
  dbStats() {
    const one = (sql: string) => Number((this.db.prepare(sql).get() as any)?.n ?? 0);
    const pageCount = one('SELECT page_count AS n FROM pragma_page_count'); const pageSize = one('SELECT page_size AS n FROM pragma_page_size'); const free = one('SELECT freelist_count AS n FROM pragma_freelist_count');
    const counts: Record<string, number> = {};
    for (const t of ['tenants', 'users', 'customers', 'conversations', 'messages', 'products', 'invoices', 'security_events', 'audit_log']) { try { counts[t] = one(`SELECT COUNT(*) AS n FROM ${t}`); } catch { counts[t] = 0; } }
    return { sizeBytes: pageCount * pageSize, freeBytes: free * pageSize, counts };
  }
  quickCheck() { const r = this.db.prepare('PRAGMA quick_check').all() as any[]; return r.map((x) => String(Object.values(x)[0])).join('; '); }
  vacuumInto(path: string) { this.db.prepare('VACUUM INTO ?').run(path); }
  // ---------- contas desativadas ----------
  isDisabled(userId: string) { const r = this.db.prepare('SELECT disabled_at FROM users WHERE id = ?').get(userId) as any; return !!r?.disabled_at; }
  setDisabled(userId: string, at: number | null) { this.db.prepare('UPDATE users SET disabled_at = ? WHERE id = ?').run(at, userId); }
  adminUsers() { return (this.db.prepare("SELECT id FROM users WHERE role = 'platform_admin' ORDER BY created_at").all() as any[]).map((r) => String(r.id)); }
  disabledUserIds() { return new Set((this.db.prepare('SELECT id FROM users WHERE disabled_at IS NOT NULL').all() as any[]).map((r) => String(r.id))); }
}
