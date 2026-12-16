import type * as P from '../../../../ports';
import type * as E from '../../../../domain/entities';
import type { Plan } from '../../../../domain/plans';
import { j, b, encodeCursor, decodeCursor, likeParam, type DB } from './util';

const tenantRow = (r: any): E.Tenant => ({ id: r.id, name: r.name, city: r.city, cnpj: r.cnpj, tenantKey: r.tenant_key, status: r.status, createdAt: r.created_at, lastActivityAt: r.last_activity_at, settings: j(r.settings_json), onboarding: j(r.onboarding_json), adminNote: r.admin_note });

export class SqliteTenantRepository implements P.TenantRepository {
  constructor(private db: DB) {}
  get(id: string) { const r = this.db.prepare('SELECT * FROM tenants WHERE id = ?').get(id); return r ? tenantRow(r) : null; }
  getByKey(key: string) { const r = this.db.prepare('SELECT * FROM tenants WHERE tenant_key = ?').get(key); return r ? tenantRow(r) : null; }
  insert(t: E.Tenant) {
    this.db.prepare('INSERT INTO tenants (id,name,city,cnpj,tenant_key,status,created_at,last_activity_at,settings_json,onboarding_json,admin_note) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(t.id, t.name, t.city, t.cnpj, t.tenantKey, t.status, t.createdAt, t.lastActivityAt, JSON.stringify(t.settings), JSON.stringify(t.onboarding), t.adminNote ?? '');
  }
  update(t: E.Tenant) {
    this.db.prepare('UPDATE tenants SET name=?,city=?,cnpj=?,status=?,last_activity_at=?,settings_json=?,onboarding_json=?,admin_note=? WHERE id=?')
      .run(t.name, t.city, t.cnpj, t.status, t.lastActivityAt, JSON.stringify(t.settings), JSON.stringify(t.onboarding), t.adminNote ?? '', t.id);
  }
  list(o: { q?: string; limit: number; cursor?: string | null }) {
    const c = decodeCursor(o.cursor);
    const params: any[] = []; let where = '1=1';
    if (o.q) { where += " AND (name LIKE ? ESCAPE '\\' OR IFNULL(cnpj,'') LIKE ? ESCAPE '\\' OR city LIKE ? ESCAPE '\\')"; const l = likeParam(o.q); params.push(l, l, l); }
    if (c) { where += ' AND (last_activity_at < ? OR (last_activity_at = ? AND id > ?))'; params.push(c[0], c[0], c[1]); }
    const rows = this.db.prepare(`SELECT * FROM tenants WHERE ${where} ORDER BY last_activity_at DESC, id ASC LIMIT ?`).all(...params, o.limit + 1) as any[];
    const items = rows.slice(0, o.limit).map(tenantRow);
    return { items, nextCursor: rows.length > o.limit ? encodeCursor([items[items.length - 1].lastActivityAt, items[items.length - 1].id]) : null };
  }
  all() { return (this.db.prepare('SELECT * FROM tenants ORDER BY last_activity_at DESC').all() as any[]).map(tenantRow); }
  delete(id: string) { this.db.prepare('DELETE FROM tenants WHERE id = ?').run(id); }
}

const userRow = (r: any): E.User => ({ id: r.id, tenantId: r.tenant_id, name: r.name, email: r.email, phone: r.phone, role: r.role, passwordHash: r.password_hash, prefs: j(r.prefs_json), failedLogins: r.failed_logins, lockedUntil: r.locked_until, createdAt: r.created_at, title: r.title, lastSeenAt: r.last_seen_at, monthConversations: r.month_conversations, monthSales: r.month_sales, perms: permsOf(r.perms_json), disabledAt: r.disabled_at ?? null });
/** Permissões gravadas: qualquer coisa fora do formato vira "todas as filas e chips". */
export function permsOf(raw: string | null | undefined): E.UserPerms {
  const p = j(raw ?? '{}', {} as any) ?? {};
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 100) : null);
  return { queues: ids(p.queues), chips: ids(p.chips), seeAll: p.seeAll === true };
}
export class SqliteUserRepository implements P.UserRepository {
  constructor(private db: DB) {}
  get(id: string) { const r = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id); return r ? userRow(r) : null; }
  getByEmail(email: string) { const r = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()); return r ? userRow(r) : null; }
  getByPhone(phone: string) { const r = this.db.prepare('SELECT * FROM users WHERE phone = ?').get(phone); return r ? userRow(r) : null; }
  insert(u: E.User) {
    this.db.prepare('INSERT INTO users (id,tenant_id,name,email,phone,role,password_hash,prefs_json,failed_logins,locked_until,created_at,title,last_seen_at,month_conversations,month_sales,perms_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(u.id, u.tenantId, u.name, u.email.toLowerCase(), u.phone, u.role, u.passwordHash, JSON.stringify(u.prefs), u.failedLogins, u.lockedUntil, u.createdAt, u.title, u.lastSeenAt ?? null, u.monthConversations ?? 0, u.monthSales ?? 0, JSON.stringify(u.perms ?? {}));
  }
  update(u: E.User) {
    this.db.prepare('UPDATE users SET name=?,email=?,phone=?,role=?,password_hash=?,prefs_json=?,failed_logins=?,locked_until=?,title=?,last_seen_at=?,month_conversations=?,month_sales=?,perms_json=COALESCE(?,perms_json) WHERE id=?')
      .run(u.name, u.email.toLowerCase(), u.phone, u.role, u.passwordHash, JSON.stringify(u.prefs), u.failedLogins, u.lockedUntil, u.title, u.lastSeenAt ?? null, u.monthConversations ?? 0, u.monthSales ?? 0, u.perms ? JSON.stringify(u.perms) : null, u.id);
  }
  listByTenant(tenantId: string) { return (this.db.prepare('SELECT * FROM users WHERE tenant_id = ? ORDER BY created_at').all(tenantId) as any[]).map(userRow); }
}

export class SqliteSessionRepository implements P.SessionRepository {
  constructor(private db: DB) {}
  insert(s: any) { this.db.prepare('INSERT INTO sessions (id,user_id,token_hash,csrf_hash,family,expires_at,created_at) VALUES (?,?,?,?,?,?,?)').run(s.id, s.userId, s.tokenHash, s.csrfHash, s.family, s.expiresAt, s.createdAt); }
  getByHash(h: string) {
    const r: any = this.db.prepare('SELECT * FROM sessions WHERE token_hash = ?').get(h);
    return r ? { id: r.id, userId: r.user_id, tokenHash: r.token_hash, csrfHash: r.csrf_hash, family: r.family, expiresAt: r.expires_at, revokedAt: r.revoked_at, replacedBy: r.replaced_by } : null;
  }
  revoke(id: string, at: number, replacedBy: string | null = null) { this.db.prepare('UPDATE sessions SET revoked_at = COALESCE(revoked_at, ?), replaced_by = COALESCE(?, replaced_by) WHERE id = ?').run(at, replacedBy, id); }
  revokeFamily(family: string, at: number) { this.db.prepare('UPDATE sessions SET revoked_at = COALESCE(revoked_at, ?) WHERE family = ?').run(at, family); }
  revokeUser(userId: string, at: number) { this.db.prepare('UPDATE sessions SET revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?').run(at, userId); }
}

export class SqliteOtpRepository implements P.OtpRepository {
  constructor(private db: DB) {}
  insert(o: any) { this.db.prepare('INSERT INTO otp_codes (id,phone,code_hash,expires_at,created_at) VALUES (?,?,?,?,?)').run(o.id, o.phone, o.codeHash, o.expiresAt, o.createdAt); }
  latest(phone: string) {
    const r: any = this.db.prepare('SELECT * FROM otp_codes WHERE phone = ? ORDER BY created_at DESC LIMIT 1').get(phone);
    return r ? { id: r.id, phone: r.phone, codeHash: r.code_hash, expiresAt: r.expires_at, attempts: r.attempts, usedAt: r.used_at } : null;
  }
  bump(id: string) { this.db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(id); }
  markUsed(id: string, at: number) { this.db.prepare('UPDATE otp_codes SET used_at = ? WHERE id = ?').run(at, id); }
}

const planRow = (r: any): Plan => ({ id: r.id, name: r.name, leadCap: r.lead_cap, priceCents: r.price_cents, extraCents: r.extra_cents, position: r.position, description: r.description });
export class SqlitePlanRepository implements P.PlanRepository {
  constructor(private db: DB) {}
  list() { return (this.db.prepare('SELECT * FROM plans ORDER BY position').all() as any[]).map(planRow); }
  get(id: string) { const r = this.db.prepare('SELECT * FROM plans WHERE id = ?').get(id); return r ? planRow(r) : null; }
  upsert(p: Plan) {
    this.db.prepare('INSERT INTO plans (id,name,lead_cap,price_cents,extra_cents,position,description) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, lead_cap=excluded.lead_cap, price_cents=excluded.price_cents, extra_cents=excluded.extra_cents, position=excluded.position, description=excluded.description')
      .run(p.id, p.name, p.leadCap, p.priceCents, p.extraCents, p.position, p.description);
  }
  countTenants(planId: string) { return (this.db.prepare("SELECT COUNT(*) c FROM subscriptions WHERE plan_id = ? AND status != 'canceled'").get(planId) as any).c; }
}

const subRow = (r: any): E.Subscription => ({ tenantId: r.tenant_id, planId: r.plan_id, overagePolicy: r.overage_policy, periodStart: r.period_start, periodEnd: r.period_end, status: r.status, paymentMethod: r.payment_method, cardLast4: r.card_last4, cardExp: r.card_exp ?? null });
export class SqliteSubscriptionRepository implements P.SubscriptionRepository {
  constructor(private db: DB) {}
  get(tenantId: string) { const r = this.db.prepare('SELECT * FROM subscriptions WHERE tenant_id = ?').get(tenantId); return r ? subRow(r) : null; }
  upsert(s: E.Subscription) {
    this.db.prepare('INSERT INTO subscriptions (tenant_id,plan_id,overage_policy,period_start,period_end,status,payment_method,card_last4,card_exp) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET plan_id=excluded.plan_id, overage_policy=excluded.overage_policy, period_start=excluded.period_start, period_end=excluded.period_end, status=excluded.status, payment_method=excluded.payment_method, card_last4=excluded.card_last4, card_exp=excluded.card_exp')
      .run(s.tenantId, s.planId, s.overagePolicy, s.periodStart, s.periodEnd, s.status, s.paymentMethod, s.cardLast4, s.cardExp ?? null);
  }
  all() { return (this.db.prepare('SELECT * FROM subscriptions').all() as any[]).map(subRow); }
}

const invRow = (r: any): E.Invoice => ({ id: r.id, tenantId: r.tenant_id, period: r.period, planLabel: r.plan_label, leads: r.leads, amountCents: r.amount_cents, method: r.method, dueDate: r.due_date, status: r.status, paidAt: r.paid_at, createdAt: r.created_at });
export class SqliteInvoiceRepository implements P.InvoiceRepository {
  constructor(private db: DB) {}
  listByTenant(tenantId: string) { return (this.db.prepare('SELECT * FROM invoices WHERE tenant_id = ? ORDER BY due_date DESC').all(tenantId) as any[]).map(invRow); }
  listAll(filter?: string) {
    const ok = filter && ['paid', 'pending', 'overdue'].includes(filter);
    const sql = `SELECT * FROM invoices ${ok ? 'WHERE status = ?' : ''} ORDER BY CASE status WHEN 'overdue' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, rowid ASC`;
    return ((ok ? this.db.prepare(sql).all(filter!) : this.db.prepare(sql).all()) as any[]).map(invRow);
  }
  get(id: string) { const r = this.db.prepare('SELECT * FROM invoices WHERE id = ?').get(id); return r ? invRow(r) : null; }
  insert(i: E.Invoice) {
    this.db.prepare('INSERT INTO invoices (id,tenant_id,period,plan_label,leads,amount_cents,method,due_date,status,paid_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(i.id, i.tenantId, i.period, i.planLabel, i.leads, i.amountCents, i.method, i.dueDate, i.status, i.paidAt, i.createdAt);
  }
  update(i: E.Invoice) { this.db.prepare('UPDATE invoices SET leads=?, amount_cents=?, status=?, paid_at=?, plan_label=? WHERE id=?').run(i.leads, i.amountCents, i.status, i.paidAt, i.planLabel, i.id); }
  findByPeriod(tenantId: string, period: string) { const r = this.db.prepare('SELECT * FROM invoices WHERE tenant_id = ? AND period = ? AND id NOT IN (SELECT invoice_id FROM invoice_billing)').get(tenantId, period); return r ? invRow(r) : null; }
}

const instRow = (r: any): E.WhatsAppInstance => ({ id: r.id, tenantId: r.tenant_id, instanceName: r.instance_name, number: r.number, server: r.server, status: r.status, tokenEnc: r.token_enc, statusSince: r.status_since, msgsToday: r.msgs_today, qr: r.qr, uptimePermille: r.uptime_permille, lastSyncAt: r.last_sync_at ?? null, mode: r.mode === 'browser' ? 'browser' : 'server', connectorHash: r.connector_hash ?? null, connectorSeenAt: r.connector_seen_at ?? null, connectorIp: r.connector_ip ?? null, connectorVersion: r.connector_version ?? null,
  label: r.label ?? null, position: r.position ?? 0, deviceId: r.device_id ?? null, moveTo: r.move_to ?? null, handoffEnc: r.handoff_enc ?? null,
  ownerUserId: r.owner_user_id ?? null, aiInbound: r.ai_inbound !== 0, aiOngoing: r.ai_ongoing !== 0,
  createdAt: r.created_at ?? null });
export class SqliteInstanceRepository implements P.InstanceRepository {
  constructor(private db: DB) {}
  /** o chip principal da loja (o primeiro da lista) */
  getByTenant(tenantId: string) { const r = this.db.prepare('SELECT * FROM whatsapp_instances WHERE tenant_id = ? ORDER BY position, rowid LIMIT 1').get(tenantId); return r ? instRow(r) : null; }
  listByTenant(tenantId: string) { return (this.db.prepare('SELECT * FROM whatsapp_instances WHERE tenant_id = ? ORDER BY position, rowid').all(tenantId) as any[]).map(instRow); }
  getByName(name: string) { const r = this.db.prepare('SELECT * FROM whatsapp_instances WHERE instance_name = ?').get(name); return r ? instRow(r) : null; }
  get(id: string) { const r = this.db.prepare('SELECT * FROM whatsapp_instances WHERE id = ?').get(id); return r ? instRow(r) : null; }
  upsert(i: E.WhatsAppInstance) {
    this.db.prepare('INSERT INTO whatsapp_instances (id,tenant_id,instance_name,number,server,status,token_enc,status_since,msgs_today,qr,uptime_permille,last_sync_at,label,position,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET number=excluded.number, server=excluded.server, status=excluded.status, token_enc=excluded.token_enc, status_since=excluded.status_since, msgs_today=excluded.msgs_today, qr=excluded.qr, uptime_permille=excluded.uptime_permille, last_sync_at=NULLIF(MAX(COALESCE(excluded.last_sync_at,0), COALESCE(whatsapp_instances.last_sync_at,0)),0)')
      .run(i.id, i.tenantId, i.instanceName, i.number, i.server, i.status, i.tokenEnc, i.statusSince, i.msgsToday, i.qr, i.uptimePermille ?? 1000, i.lastSyncAt ?? null, i.label ?? null, i.position ?? this.nextPosition(i.tenantId), i.createdAt ?? i.statusSince);
  }
  nextPosition(tenantId: string) { return ((this.db.prepare('SELECT MAX(position) m FROM whatsapp_instances WHERE tenant_id = ?').get(tenantId) as any)?.m ?? -1) + 1; }
  touchSync(id: string, at: number) { this.db.prepare('UPDATE whatsapp_instances SET last_sync_at = ? WHERE id = ?').run(at, id); }
  listAll() { return (this.db.prepare("SELECT w.* FROM whatsapp_instances w JOIN tenants t ON t.id = w.tenant_id ORDER BY CASE w.status WHEN 'connected' THEN 1 ELSE 0 END, w.rowid").all() as any[]).map(instRow); }
  setMode(id: string, mode: E.WhatsAppMode) { this.db.prepare('UPDATE whatsapp_instances SET mode = ? WHERE id = ?').run(mode, id); }
  setConnector(id: string, c: { hash?: string | null; seenAt?: number | null; ip?: string | null; version?: string | null }) {
    const sets: string[] = []; const args: any[] = [];
    if (c.hash !== undefined) { sets.push('connector_hash = ?'); args.push(c.hash); }
    if (c.seenAt !== undefined) { sets.push('connector_seen_at = ?'); args.push(c.seenAt); }
    if (c.ip !== undefined) { sets.push('connector_ip = ?'); args.push(c.ip); }
    if (c.version !== undefined) { sets.push('connector_version = ?'); args.push(c.version); }
    if (sets.length) this.db.prepare(`UPDATE whatsapp_instances SET ${sets.join(', ')} WHERE id = ?`).run(...args, id);
  }
  getByConnectorHash(hash: string) { const r = this.db.prepare('SELECT * FROM whatsapp_instances WHERE connector_hash = ?').get(hash); return r ? instRow(r) : null; }
  setPlacement(id: string, p: { deviceId?: string | null; moveTo?: string | null; handoffEnc?: string | null; label?: string | null; position?: number; ownerUserId?: string | null; aiInbound?: boolean; aiOngoing?: boolean }) {
    const cols: [keyof typeof p, string][] = [['deviceId', 'device_id'], ['moveTo', 'move_to'], ['handoffEnc', 'handoff_enc'], ['label', 'label'], ['position', 'position'], ['ownerUserId', 'owner_user_id']];
    const sets: string[] = []; const args: any[] = [];
    for (const [k, col] of cols) if (p[k] !== undefined) { sets.push(`${col} = ?`); args.push(p[k]); }
    if (p.aiInbound !== undefined) { sets.push('ai_inbound = ?'); args.push(p.aiInbound ? 1 : 0); }
    if (p.aiOngoing !== undefined) { sets.push('ai_ongoing = ?'); args.push(p.aiOngoing ? 1 : 0); }
    if (sets.length) this.db.prepare(`UPDATE whatsapp_instances SET ${sets.join(', ')} WHERE id = ?`).run(...args, id);
  }
  /** chips que rodam no computador ou que estão indo para ele */
  listForDevice(deviceId: string) { return (this.db.prepare('SELECT * FROM whatsapp_instances WHERE device_id = ? OR move_to = ? ORDER BY position, rowid').all(deviceId, deviceId) as any[]).map(instRow); }
  delete(id: string) { this.db.prepare('DELETE FROM whatsapp_instances WHERE id = ?').run(id); this.db.prepare('UPDATE conversations SET instance_id = NULL WHERE instance_id = ?').run(id); }
}

const deviceRow = (r: any): E.Device => ({ id: r.id, tenantId: r.tenant_id, name: r.name, tokenHash: r.token_hash, platform: r.platform, version: r.version ?? null, ip: r.ip ?? null, createdBy: r.created_by ?? null, createdAt: r.created_at, lastSeenAt: r.last_seen_at ?? null, revokedAt: r.revoked_at ?? null });
export class SqliteDeviceRepository implements P.DeviceRepository {
  constructor(private db: DB) {}
  insert(x: E.Device) { this.db.prepare('INSERT INTO devices (id,tenant_id,name,token_hash,platform,version,ip,created_by,created_at,last_seen_at,revoked_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(x.id, x.tenantId, x.name, x.tokenHash, x.platform, x.version, x.ip, x.createdBy, x.createdAt, x.lastSeenAt, x.revokedAt); }
  get(id: string) { const r = this.db.prepare('SELECT * FROM devices WHERE id = ?').get(id); return r ? deviceRow(r) : null; }
  getByHash(hash: string) { const r = this.db.prepare('SELECT * FROM devices WHERE token_hash = ?').get(hash); return r ? deviceRow(r) : null; }
  listByTenant(tenantId: string) { return (this.db.prepare('SELECT * FROM devices WHERE tenant_id = ? AND revoked_at IS NULL ORDER BY created_at').all(tenantId) as any[]).map(deviceRow); }
  touch(id: string, t: { at: number; ip?: string | null; version?: string | null }) { this.db.prepare('UPDATE devices SET last_seen_at = ?, ip = COALESCE(?, ip), version = COALESCE(?, version) WHERE id = ?').run(t.at, t.ip ?? null, t.version ?? null, id); }
  rename(id: string, name: string) { this.db.prepare('UPDATE devices SET name = ? WHERE id = ?').run(name, id); }
  revoke(id: string, at: number) { this.db.prepare('UPDATE devices SET revoked_at = COALESCE(revoked_at, ?) WHERE id = ?').run(at, id); }
}
void b;
