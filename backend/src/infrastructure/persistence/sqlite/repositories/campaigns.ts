import type * as P from '../../../../ports';
import type * as E from '../../../../domain/entities';
import { DEFAULT_AUDIENCE, DEFAULT_PACE } from '../../../../domain/campaign';
import { j, b, type DB } from './util';
import { custRow } from './crm';

const campRow = (r: any): E.Campaign => ({
  id: r.id, tenantId: r.tenant_id, name: r.name, status: r.status, messages: j(r.messages_json, []), optOutHint: b(r.opt_out_hint),
  audience: { ...DEFAULT_AUDIENCE, ...j(r.audience_json, {}) }, pace: { ...DEFAULT_PACE, ...j(r.pace_json, {}) },
  createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at, startedAt: r.started_at, finishedAt: r.finished_at,
  nextAt: r.next_at, sentSinceBreak: r.sent_since_break, breakEvery: r.break_every, waitReason: r.wait_reason,
});
const targetRow = (r: any): E.CampaignTarget => ({
  campaignId: r.campaign_id, tenantId: r.tenant_id, customerId: r.customer_id, conversationId: r.conversation_id, instanceId: r.instance_id, position: r.position,
  status: r.status, sentAt: r.sent_at, messageId: r.message_id, variant: r.variant, reason: r.reason, source: r.source === 'list' ? 'list' : 'base',
});

export class SqliteCampaignRepository implements P.CampaignRepository {
  constructor(private db: DB) {}
  insert(c: E.Campaign) {
    this.db.prepare('INSERT INTO campaigns (id,tenant_id,name,status,messages_json,opt_out_hint,audience_json,pace_json,created_by,created_at,updated_at,started_at,finished_at,next_at,sent_since_break,break_every,wait_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(c.id, c.tenantId, c.name, c.status, JSON.stringify(c.messages), c.optOutHint ? 1 : 0, JSON.stringify(c.audience), JSON.stringify(c.pace), c.createdBy, c.createdAt, c.updatedAt, c.startedAt, c.finishedAt, c.nextAt, c.sentSinceBreak, c.breakEvery, c.waitReason);
  }
  update(c: E.Campaign) {
    this.db.prepare('UPDATE campaigns SET name=?,status=?,messages_json=?,opt_out_hint=?,audience_json=?,pace_json=?,updated_at=?,started_at=?,finished_at=?,next_at=?,sent_since_break=?,break_every=?,wait_reason=? WHERE tenant_id=? AND id=?')
      .run(c.name, c.status, JSON.stringify(c.messages), c.optOutHint ? 1 : 0, JSON.stringify(c.audience), JSON.stringify(c.pace), c.updatedAt, c.startedAt, c.finishedAt, c.nextAt, c.sentSinceBreak, c.breakEvery, c.waitReason, c.tenantId, c.id);
  }
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM campaigns WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? campRow(r) : null; }
  list(tenantId: string) { return (this.db.prepare('SELECT * FROM campaigns WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 200').all(tenantId) as any[]).map(campRow); }
  delete(tenantId: string, id: string) { this.db.prepare('DELETE FROM campaigns WHERE tenant_id = ? AND id = ?').run(tenantId, id); }
  running() { return (this.db.prepare("SELECT * FROM campaigns WHERE status = 'running' ORDER BY started_at").all() as any[]).map(campRow); }

  audience(tenantId: string): P.AudienceRow[] {
    const rows = this.db.prepare(`
      SELECT c.*, v.id AS v_id, v.instance_id AS v_instance, v.imported_at AS v_imported, v.last_inbound_at AS v_in, v.last_message_at AS v_last, v.assigned_to AS v_assigned,
        (SELECT MAX(t.sent_at) FROM campaign_targets t WHERE t.tenant_id = c.tenant_id AND t.customer_id = c.id AND t.status = 'sent') AS v_campaign
      FROM customers c
      LEFT JOIN conversations v ON v.id = (SELECT x.id FROM conversations x WHERE x.tenant_id = c.tenant_id AND x.customer_id = c.id ORDER BY x.last_message_at DESC LIMIT 1)
      WHERE c.tenant_id = ?`).all(tenantId) as any[];
    return rows.map((r) => ({ customer: custRow(r), conversationId: r.v_id ?? null, instanceId: r.v_instance ?? null, importedAt: r.v_imported ?? null, lastInboundAt: r.v_in ?? null, lastMessageAt: r.v_last ?? null, assignedTo: r.v_assigned ?? null, lastCampaignAt: r.v_campaign ?? null }));
  }
  addTargets(targets: E.CampaignTarget[]) {
    const st = this.db.prepare('INSERT OR IGNORE INTO campaign_targets (campaign_id,tenant_id,customer_id,conversation_id,instance_id,position,status,sent_at,message_id,variant,reason,source) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    for (const t of targets) st.run(t.campaignId, t.tenantId, t.customerId, t.conversationId, t.instanceId, t.position, t.status, t.sentAt, t.messageId, t.variant, t.reason, t.source ?? 'base');
  }
  next(campaignId: string, skipChips: string[]) {
    const skip = skipChips.length ? ` AND (instance_id IS NULL OR instance_id NOT IN (${skipChips.map(() => '?').join(',')}))` : '';
    const r = this.db.prepare(`SELECT * FROM campaign_targets WHERE campaign_id = ? AND status = 'pending'${skip} ORDER BY position LIMIT 1`).get(campaignId, ...skipChips);
    return r ? targetRow(r) : null;
  }
  pending(campaignId: string) { return (this.db.prepare("SELECT COUNT(*) AS n FROM campaign_targets WHERE campaign_id = ? AND status = 'pending'").get(campaignId) as any).n as number; }
  mark(campaignId: string, customerId: string, p: { status: E.CampaignTargetStatus; sentAt?: number | null; messageId?: string | null; variant?: number | null; reason?: string | null; conversationId?: string | null }) {
    this.db.prepare('UPDATE campaign_targets SET status = ?, sent_at = ?, message_id = ?, variant = ?, reason = ?, conversation_id = COALESCE(?, conversation_id) WHERE campaign_id = ? AND customer_id = ?')
      .run(p.status, p.sentAt ?? null, p.messageId ?? null, p.variant ?? null, p.reason ?? null, p.conversationId ?? null, campaignId, customerId);
  }
  skipPending(campaignId: string, reason: string) { this.db.prepare("UPDATE campaign_targets SET status = 'skipped', reason = ? WHERE campaign_id = ? AND status = 'pending'").run(reason, campaignId); }
  stats(campaignId: string, dayStart: number): P.CampaignStats {
    const a = this.db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(status = 'pending'), 0) AS pending, COALESCE(SUM(status = 'sent'), 0) AS sent, COALESCE(SUM(status = 'failed'), 0) AS failed,
      COALESCE(SUM(status = 'skipped'), 0) AS skipped, COALESCE(SUM(status = 'sent' AND sent_at >= ?), 0) AS today FROM campaign_targets WHERE campaign_id = ?`).get(dayStart, campaignId) as any;
    // respondeu = o cliente escreveu depois do disparo (em qualquer conversa com a loja)
    const replied = (this.db.prepare(`SELECT COUNT(*) AS n FROM campaign_targets t WHERE t.campaign_id = ? AND t.status = 'sent'
      AND EXISTS (SELECT 1 FROM conversations v WHERE v.tenant_id = t.tenant_id AND v.customer_id = t.customer_id AND v.last_inbound_at > t.sent_at)`).get(campaignId) as any).n;
    const optedOut = (this.db.prepare(`SELECT COUNT(*) AS n FROM campaign_targets t JOIN customers c ON c.id = t.customer_id AND c.tenant_id = t.tenant_id WHERE t.campaign_id = ? AND t.status = 'sent' AND c.opt_out_at >= t.sent_at`).get(campaignId) as any).n;
    return { total: a.total, pending: a.pending, sent: a.sent, failed: a.failed, skipped: a.skipped, replied, optedOut, sentToday: a.today };
  }
  recent(campaignId: string, limit: number) {
    return (this.db.prepare(`SELECT * FROM campaign_targets WHERE campaign_id = ? AND status <> 'pending' ORDER BY COALESCE(sent_at, 0) DESC, position DESC LIMIT ?`).all(campaignId, limit) as any[]).map(targetRow);
  }
  sentOnChipSince(instanceId: string, since: number) { return (this.db.prepare("SELECT COUNT(*) AS n FROM campaign_targets WHERE instance_id = ? AND status = 'sent' AND sent_at >= ?").get(instanceId, since) as any).n as number; }
  lastOnChip(instanceId: string) { return ((this.db.prepare("SELECT MAX(sent_at) AS t FROM campaign_targets WHERE instance_id = ? AND status = 'sent'").get(instanceId) as any)?.t ?? null) as number | null; }
  replaceList(campaignId: string, tenantId: string, rows: P.CampaignListRow[]) {
    this.db.prepare('DELETE FROM campaign_list WHERE campaign_id = ?').run(campaignId);
    const st = this.db.prepare('INSERT OR IGNORE INTO campaign_list (campaign_id, tenant_id, phone, name, line) VALUES (?,?,?,?,?)');
    for (const r of rows) st.run(campaignId, tenantId, r.phone, r.name, r.line);
  }
  listRows(campaignId: string) { return (this.db.prepare('SELECT phone, name, line FROM campaign_list WHERE campaign_id = ? ORDER BY line').all(campaignId) as any[]).map((r) => ({ phone: String(r.phone), name: r.name ?? null, line: Number(r.line) })); }
  listCount(campaignId: string) { return Number((this.db.prepare('SELECT COUNT(*) AS n FROM campaign_list WHERE campaign_id = ?').get(campaignId) as any).n); }
  addEvent(e: P.CampaignEvent) { this.db.prepare('INSERT INTO campaign_events (id, campaign_id, tenant_id, kind, text, actor, at) VALUES (?,?,?,?,?,?,?)').run(e.id, e.campaignId, e.tenantId, e.kind, e.text, e.actor, e.at); }
  events(campaignId: string) { return (this.db.prepare('SELECT * FROM campaign_events WHERE campaign_id = ? ORDER BY at, rowid').all(campaignId) as any[]).map((r) => ({ id: r.id, campaignId: r.campaign_id, tenantId: r.tenant_id, kind: r.kind, text: r.text, actor: r.actor ?? null, at: Number(r.at) })); }
  timeline(campaignId: string, limit: number, before: number | null) {
    // envios (e pulados/falhas) do mais recente; para cada enviado, a primeira mensagem do cliente depois do envio
    const rows = this.db.prepare(`SELECT t.*, c.name AS customer_name, c.opt_out_at AS customer_opt_out,
        (SELECT m.created_at FROM messages m JOIN conversations v ON v.id = m.conversation_id WHERE v.tenant_id = t.tenant_id AND v.customer_id = t.customer_id AND m.direction = 'in' AND m.kind <> 'reaction' AND t.status = 'sent' AND m.created_at > t.sent_at ORDER BY m.created_at LIMIT 1) AS replied_at,
        (SELECT m.text FROM messages m JOIN conversations v ON v.id = m.conversation_id WHERE v.tenant_id = t.tenant_id AND v.customer_id = t.customer_id AND m.direction = 'in' AND m.kind <> 'reaction' AND t.status = 'sent' AND m.created_at > t.sent_at ORDER BY m.created_at LIMIT 1) AS reply_text
      FROM campaign_targets t LEFT JOIN customers c ON c.id = t.customer_id AND c.tenant_id = t.tenant_id
      WHERE t.campaign_id = ? AND t.status <> 'pending' AND t.sent_at IS NOT NULL AND (? IS NULL OR t.sent_at < ?)
      ORDER BY t.sent_at DESC, t.position DESC LIMIT ?`).all(campaignId, before, before, limit) as any[];
    return rows.map((r) => ({ ...targetRow(r), customerName: r.customer_name ?? null, optOutAt: r.customer_opt_out ?? null, repliedAt: r.replied_at ?? null, replyText: r.reply_text ?? null }));
  }
  lastSendTo(tenantId: string, customerId: string) { return ((this.db.prepare("SELECT MAX(sent_at) AS t FROM campaign_targets WHERE tenant_id = ? AND customer_id = ? AND status = 'sent'").get(tenantId, customerId) as any)?.t ?? null) as number | null; }
  leads(campaignId: string, f: { status: E.CampaignTargetStatus | null; limit: number; offset: number }) {
    // pending primeiro (próximos a receber), depois sent mais recente, depois os outros; nome e telefone do cliente;
    // repliedAt quando o cliente escreveu depois do envio; optOutAt quando ele pediu para sair.
    const where = f.status ? "AND t.status = ?" : '';
    const args: any[] = [campaignId];
    if (f.status) args.push(f.status);
    const total = Number((this.db.prepare(`SELECT COUNT(*) AS n FROM campaign_targets t WHERE t.campaign_id = ? ${where}`).get(...args) as any).n);
    const rows = this.db.prepare(`
      SELECT t.position, t.customer_id, t.status, t.sent_at, t.conversation_id, t.variant, t.reason,
        c.name AS customer_name, c.phone AS customer_phone, c.opt_out_at AS customer_opt_out,
        (SELECT MIN(m.created_at) FROM messages m JOIN conversations v ON v.id = m.conversation_id
          WHERE v.tenant_id = t.tenant_id AND v.customer_id = t.customer_id AND m.direction = 'in' AND m.kind <> 'reaction' AND t.status = 'sent' AND m.created_at > t.sent_at) AS replied_at
      FROM campaign_targets t LEFT JOIN customers c ON c.id = t.customer_id AND c.tenant_id = t.tenant_id
      WHERE t.campaign_id = ? ${where}
      ORDER BY (t.status = 'pending') DESC, (t.status = 'sent') DESC, t.position ASC
      LIMIT ? OFFSET ?`).all(...args, f.limit, f.offset) as any[];
    const items: P.CampaignLeadRow[] = rows.map((r) => ({
      position: Number(r.position), customerId: r.customer_id, customerName: r.customer_name ?? null, phone: String(r.customer_phone ?? ''),
      status: r.status, sentAt: r.sent_at ?? null, conversationId: r.conversation_id ?? null,
      variant: r.variant ?? null, reason: r.reason ?? null, repliedAt: r.replied_at ?? null, optOutAt: r.customer_opt_out ?? null,
    }));
    return { items, total };
  }
}
