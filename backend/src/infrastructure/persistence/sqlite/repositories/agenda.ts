import type * as P from '../../../../ports';
import type { DB } from './util';

const apptRow = (r: any): P.Appointment => ({
  id: r.id, tenantId: r.tenant_id, conversationId: r.conversation_id ?? null, customerId: r.customer_id ?? null, start: Number(r.start_at), end: Number(r.end_at),
  status: r.status, source: r.source, provider: r.provider, externalId: r.external_id ?? null, link: r.link ?? null, title: r.title ?? '', createdBy: r.created_by ?? null,
  createdAt: Number(r.created_at), canceledAt: r.canceled_at == null ? null : Number(r.canceled_at),
});
const json = (v: unknown, d: any) => { try { return v ? JSON.parse(String(v)) : d; } catch { return d; } };

export class SqliteAgendaRepository implements P.AgendaRepository {
  constructor(private db: DB) {}
  get(tenantId: string) {
    const r = this.db.prepare('SELECT * FROM agenda WHERE tenant_id = ?').get(tenantId) as any;
    return r ? { rules: json(r.rules_json, {}), google: json(r.google_json, {}), calendly: json(r.calendly_json, {}), updatedAt: Number(r.updated_at) } : null;
  }
  save(tenantId: string, a: { rules: unknown; google: unknown; calendly: unknown }, at: number) {
    this.db.prepare('INSERT INTO agenda (tenant_id, rules_json, google_json, calendly_json, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(tenant_id) DO UPDATE SET rules_json = excluded.rules_json, google_json = excluded.google_json, calendly_json = excluded.calendly_json, updated_at = excluded.updated_at')
      .run(tenantId, JSON.stringify(a.rules ?? {}), JSON.stringify(a.google ?? {}), JSON.stringify(a.calendly ?? {}), at);
  }
  insertAppointment(x: P.Appointment) {
    this.db.prepare('INSERT INTO appointments (id, tenant_id, conversation_id, customer_id, start_at, end_at, status, source, provider, external_id, link, title, created_by, created_at, canceled_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(x.id, x.tenantId, x.conversationId, x.customerId, x.start, x.end, x.status, x.source, x.provider, x.externalId, x.link, x.title, x.createdBy, x.createdAt, x.canceledAt);
  }
  updateAppointment(x: P.Appointment) {
    this.db.prepare('UPDATE appointments SET status = ?, provider = ?, external_id = ?, link = ?, canceled_at = ? WHERE tenant_id = ? AND id = ?').run(x.status, x.provider, x.externalId, x.link, x.canceledAt, x.tenantId, x.id);
  }
  getAppointment(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM appointments WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? apptRow(r) : null; }
  booked(tenantId: string, from: number, to: number) {
    return (this.db.prepare("SELECT * FROM appointments WHERE tenant_id = ? AND status = 'booked' AND end_at > ? AND start_at < ? ORDER BY start_at").all(tenantId, from, to) as any[]).map(apptRow);
  }
  byConversation(tenantId: string, conversationId: string) {
    return (this.db.prepare('SELECT * FROM appointments WHERE tenant_id = ? AND conversation_id = ? ORDER BY start_at DESC LIMIT 20').all(tenantId, conversationId) as any[]).map(apptRow);
  }
}
