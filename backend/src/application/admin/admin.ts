import type { Deps, Actor } from '../shared';
import { requireFound, thisMonth, audit, today } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { formatBRL, formatBRLShort, formatInt, parseBRL } from '../../domain/money';
import { formatIntl } from '../../domain/phone';
import { ddmm, ddmmyyyy, hhmm, lastInteractionLabel, monthLabel, MONTHS, TIME } from '../../domain/time';
import type * as E from '../../domain/entities';
import { invoiceDto } from '../billing/billing';

/** Casos de uso do painel da plataforma (só platform_admin; RBAC aplicado na rota). */
const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T12:00:00Z') + n * TIME.DAY).toISOString().slice(0, 10);

function tenantRow(d: Deps, t: E.Tenant) {
  const sub = d.repos.subscriptions.get(t.id);
  const plan = sub ? d.repos.plans.get(sub.planId) : null;
  const used = d.repos.stats.leadCount(t.id, thisMonth(d));
  const inst = d.repos.instances.getByTenant(t.id);
  const rows = d.repos.stats.range(t.id, addDays(today(d), -6), today(d));
  const sales = rows.reduce((a, r) => a + r.sales, 0);
  const revenue = rows.reduce((a, r) => a + r.revenueCents, 0);
  const late = d.repos.invoices.listByTenant(t.id).some((i) => i.status === 'overdue');
  const cap = plan?.leadCap ?? 0;
  return {
    id: t.id, name: t.name, city: t.city, status: t.status, plan: plan?.name ?? '—', planId: plan?.id ?? null, used, cap, leads: `${formatInt(used)} / ${formatInt(cap)}`, pct: cap ? Math.round((used / cap) * 100) : 0,
    sales, salesLabel: formatInt(sales), revenue: formatBRLShort(revenue), chipOk: inst?.status === 'connected', chip: inst?.status === 'connected' ? 'Conectado' : 'Desconectado',
    payOk: !late, pay: late ? 'Vencida' : 'Em dia', mrr: plan?.priceCents != null ? formatBRLShort(plan.priceCents) : '—', mrrCents: plan?.priceCents ?? 0,
  };
}

export function adminOverview(d: Deps) {
  const m = d.repos.stats.platformMetrics(thisMonth(d)) ?? {};
  const overdue = d.repos.invoices.listAll('overdue');
  return {
    month: monthLabel(d.clock.now(), d.config.tzOffsetMin),
    mrr: m.mrrCents != null ? formatBRLShort(m.mrrCents) : '—', mrrDelta: m.mrrDelta ?? '',
    activeStores: m.activeStores ?? d.repos.tenants.all().filter((t) => t.status === 'active').length, newStores: m.newStores ?? 0, churned: m.churned ?? 0,
    leads: formatInt(m.leads ?? 0), capacityPct: m.capacityPct ?? '',
    chips: { connected: m.chipsConnected ?? 0, total: m.chipsTotal ?? 0, disconnected: (m.chipsTotal ?? 0) - (m.chipsConnected ?? 0) },
    recovered: m.recoveredCents != null ? `R$ ${(m.recoveredCents / 100 / 1e6).toFixed(2).replace('.', ',')} mi` : '—', recoveredSales: formatInt(m.recoveredSales ?? 0),
    alerts: { storesNearCap: m.storesNearCap ?? 0, overdueCount: overdue.length, overdueTotal: formatBRLShort(overdue.reduce((a, i) => a + i.amountCents, 0)) },
    ai: m.ai ?? null,
    plans: d.repos.plans.list().filter((p) => p.leadCap != null).map((p) => ({ id: p.id, name: p.name, leads: formatInt(p.leadCap!), price: formatBRLShort(p.priceCents ?? 0), extra: formatBRL(p.extraCents), stores: m.storesByPlan?.[p.id] ?? d.repos.plans.countTenants(p.id) })),
    badges: { overdue: overdue.length, chipsOff: (m.chipsTotal ?? 0) - (m.chipsConnected ?? 0) },
  };
}

export function adminTenants(d: Deps, f: { q?: string; filter?: string; limit?: number; cursor?: string }) {
  const limit = Math.min(100, Math.max(1, Number(f.limit ?? 6)));
  let rows = d.repos.tenants.all().map((t) => tenantRow(d, t));
  if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.city.toLowerCase().includes(q)); }
  if (f.filter === 'atencao') rows = rows.filter((r) => !r.chipOk || r.pct >= 90);
  if (f.filter === 'inad') rows = rows.filter((r) => !r.payOk);
  const start = f.cursor ? Number(Buffer.from(f.cursor, 'base64url').toString()) || 0 : 0;
  const items = rows.slice(start, start + limit);
  return { items, total: rows.length, nextCursor: start + limit < rows.length ? Buffer.from(String(start + limit)).toString('base64url') : null };
}

export function adminTenantDetail(d: Deps, id: string) {
  const t = requireFound(d.repos.tenants.get(id), 'Loja');
  const row = tenantRow(d, t);
  const owner = d.repos.users.listByTenant(id).find((u) => u.role === 'owner');
  const users = d.repos.users.listByTenant(id);
  const sub = d.repos.subscriptions.get(id);
  const plan = sub ? d.repos.plans.get(sub.planId) : null;
  const inst = d.repos.instances.getByTenant(id);
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const roi = plan?.priceCents ? Math.floor(d.repos.stats.range(id, addDays(today(d), -6), today(d)).reduce((a, r) => a + r.revenueCents, 0) / plan.priceCents) : 0;
  const plans = new Map(d.repos.plans.list().map((p) => [p.id, p.name]));
  const TL: Record<string, (m: any) => [string, string] | null> = {
    'sale.recovered': (m) => [`Venda recuperada ${formatBRL(Number(m.amountCents ?? 0))}`, 'var(--ac)'],
    'queue.create': (m) => [`Nova fila criada: ${m.name ?? ''}`, 'var(--bl)'],
    'billing.plan.change': (m) => [`Mudança de plano ${plans.get(m.from) ?? m.from} → ${plans.get(m.to) ?? m.to}`, 'var(--ac)'],
    'whatsapp.connected': () => ['Chip conectado', 'var(--or)'],
    'whatsapp.disconnected': () => ['Chip desconectado', 'var(--or)'],
    'tenant.created': () => ['Conta criada', 'var(--mu)'],
    'admin.tenant.suspend': () => ['Loja suspensa pelo admin', 'var(--rd)'],
  };
  const timeline = d.repos.audit.list({ tenantId: id, limit: 300 }).map((a) => {
    const base = a.meta?.timeline ? [String(a.meta.timeline), String(a.meta.color ?? 'var(--mu)')] as [string, string] : TL[a.action]?.(a.meta) ?? null;
    if (!base) return null;
    const when = a.meta?.whenLabel ? String(a.meta.whenLabel) : `${lastInteractionLabel(a.createdAt, now, tz)}${a.actor && a.actor !== 'sistema' ? ` · ${a.actor.split(' ')[0]}` : ''}`;
    return { text: base[0], color: base[1], when };
  }).filter(Boolean).slice(0, 5);
  return {
    ...row, cnpj: t.cnpj, owner: owner ? { name: owner.name, email: owner.email } : null, adminNote: t.adminNote,
    planSince: sub ? ddmm(sub.periodStart, tz) : null, planPrice: plan?.priceCents != null ? `${formatBRLShort(plan.priceCents)}/mês` : '—', roi: `${roi}×`,
    health: { label: t.status === 'suspended' ? 'Suspensa' : 'Boa', detail: `Usa todo dia · ${users.length} atendente${users.length === 1 ? '' : 's'}` },
    instance: inst ? { id: inst.id, number: inst.number ? formatIntl(inst.number) : '—', status: inst.status, statusLabel: inst.status === 'connected' ? 'Conectado' : 'Desconectado', uptime: `${(inst.uptimePermille / 10).toFixed(1).replace('.', ',')}%`, server: `${inst.server} · #${inst.id.slice(-4)}` } : null,
    invoices: d.repos.invoices.listByTenant(id).map((i) => ({ ...invoiceDto(i, plan?.leadCap ?? null, plan?.extraCents ?? 0, false, tz), method: i.method })),
    timeline,
  };
}

export function suspendTenant(d: Deps, actor: Actor, id: string, suspend = true) {
  const t = requireFound(d.repos.tenants.get(id), 'Loja');
  d.repos.tenants.update({ ...t, status: suspend ? 'suspended' : 'active' });
  if (suspend) for (const u of d.repos.users.listByTenant(id)) d.repos.sessions.revokeUser(u.id, d.clock.now());
  audit(d, actor, suspend ? 'admin.tenant.suspend' : 'admin.tenant.reactivate', id, {}, id);
  return { id, status: suspend ? 'suspended' : 'active' };
}

export function updateTenantNote(d: Deps, actor: Actor, id: string, note: string) {
  const t = requireFound(d.repos.tenants.get(id), 'Loja');
  d.repos.tenants.update({ ...t, adminNote: String(note ?? '').slice(0, 2000) });
  audit(d, actor, 'admin.tenant.note', id, {}, null);
  return { ok: true };
}

export function updatePlans(d: Deps, actor: Actor, plans: { id: string; leadCap?: number | string; price?: number | string; extra?: number | string }[]) {
  if (!Array.isArray(plans) || !plans.length) throw invalid('Envie a lista de planos');
  d.uow.transaction(() => {
    for (const p of plans) {
      const cur = requireFound(d.repos.plans.get(p.id), 'Plano');
      const cap = p.leadCap != null ? Number(String(p.leadCap).replace(/\./g, '')) : cur.leadCap;
      const price = p.price != null ? (typeof p.price === 'number' ? p.price : parseBRL(p.price)) : cur.priceCents;
      const extra = p.extra != null ? (typeof p.extra === 'number' ? p.extra : parseBRL(p.extra)) : cur.extraCents;
      if (cap != null && (!Number.isInteger(cap) || cap <= 0)) throw invalid(`Leads inválidos em ${cur.name}`);
      if (price != null && (!Number.isFinite(price) || price < 0)) throw invalid(`Preço inválido em ${cur.name}`);
      if (!Number.isFinite(extra) || extra < 0) throw invalid(`Lead extra inválido em ${cur.name}`);
      d.repos.plans.upsert({ ...cur, leadCap: cap, priceCents: price, extraCents: extra });
    }
    audit(d, actor, 'admin.plans.update', null, { plans: plans.map((p) => p.id) }, null);
  });
  return { items: d.repos.plans.list() };
}

export function adminInstances(d: Deps, filter = 'off') {
  const m = d.repos.stats.platformMetrics(thisMonth(d)) ?? {};
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const rows = d.repos.instances.listAll().map((i) => {
    const t = d.repos.tenants.get(i.tenantId)!;
    const ok = i.status === 'connected';
    const mins = Math.floor((now - i.statusSince) / 60_000);
    const since = ok ? (i.statusSince >= now - 60_000 ? 'agora' : ddmmyyyy(i.statusSince, tz)) : (mins < 60 ? `há ${mins} min` : `há ${Math.floor(mins / 60)} h${mins % 60 ? ` ${String(mins % 60).padStart(2, '0')} min` : ''}`);
    return { id: i.id, store: t.name, number: i.number ? formatIntl(i.number) : '—', server: i.server, ok, pending: i.status === 'qr_pending', status: ok ? (i.qr === 'reconnected' ? 'Reconectado' : 'Conectado') : i.status === 'qr_pending' ? 'Aguardando QR' : 'Desconectado', since, msgsToday: formatInt(ok ? i.msgsToday : 0) };
  });
  return { msgsPerMin: m.chipsMsgsPerMin ?? '—', uptime: m.chipsUptime ?? '—', servers: m.servers ?? [], connected: m.chipsConnected ?? rows.filter((r) => r.ok).length, disconnected: (m.chipsTotal ?? rows.length) - (m.chipsConnected ?? rows.filter((r) => r.ok).length), items: filter === 'todos' ? rows : rows.filter((r) => !r.ok && !r.pending) };
}

export async function reconnectInstance(d: Deps, actor: Actor, id: string) {
  const inst = requireFound(d.repos.instances.get(id), 'Instância');
  try { await d.whatsapp.getQr(inst.instanceName); } catch (e) { throw new DomainError('UPSTREAM', 'Evolution API indisponível'); }
  const st = await d.whatsapp.getStatus(inst.instanceName).catch(() => 'close' as const);
  const now = d.clock.now();
  const wasOff = inst.status !== 'connected';
  const connected = st === 'open';
  d.repos.instances.upsert({ ...inst, status: connected ? 'connected' : 'qr_pending', statusSince: now, qr: connected ? 'reconnected' : inst.qr });
  if (connected && wasOff) {
    const month = thisMonth(d); const m = d.repos.stats.platformMetrics(month);
    if (m) d.repos.stats.savePlatformMetrics(month, { ...m, chipsConnected: Math.min(m.chipsTotal, (m.chipsConnected ?? 0) + 1) });
  }
  audit(d, actor, 'admin.instance.reconnect', id, { result: st }, inst.tenantId);
  return { id, status: connected ? 'connected' : 'qr_pending' };
}

export function adminInvoices(d: Deps, filter = 'todas') {
  const map: Record<string, string> = { paga: 'paid', pend: 'pending', venc: 'overdue' };
  const tz = d.config.tzOffsetMin;
  const m = d.repos.stats.platformMetrics(thisMonth(d)) ?? {};
  // ciclo atual: tudo que está em aberto + o que foi pago neste mês
  const month = thisMonth(d);
  const all = d.repos.invoices.listAll().filter((i) => i.status !== 'paid' || i.period === month);
  const items = all.filter((i) => filter === 'todas' || i.status === map[filter]).map((i) => ({ ...invoiceDto(i, null, 0, false, tz), store: d.repos.tenants.get(i.tenantId)?.name ?? '—', leads: formatInt(i.leads), late: i.status === 'overdue' }));
  const sum = (s: string) => all.filter((i) => i.status === s).reduce((a, i) => a + i.amountCents, 0);
  return { month: monthLabel(d.clock.now(), d.config.tzOffsetMin).toLowerCase(), platform: m.billing ?? null, items, totals: { paid: formatBRL(sum('paid')), pending: formatBRL(sum('pending')), overdue: formatBRL(sum('overdue')), overdueCount: all.filter((i) => i.status === 'overdue').length, pendingCount: all.filter((i) => i.status === 'pending').length, paidCount: all.filter((i) => i.status === 'paid').length } };
}

export function markInvoicePaid(d: Deps, actor: Actor, id: string) {
  const inv = requireFound(d.repos.invoices.get(id), 'Fatura');
  if (inv.status === 'paid') return { id, status: 'paid' };
  d.repos.invoices.update({ ...inv, status: 'paid', paidAt: d.clock.now() });
  audit(d, actor, 'admin.invoice.paid', id, { amountCents: inv.amountCents }, inv.tenantId);
  return { id, status: 'paid' };
}

export function adminAudit(d: Deps, limit = 100) {
  const tz = d.config.tzOffsetMin;
  return { items: d.repos.audit.list({ limit: Math.min(500, limit) }).map((a) => ({ id: a.id, action: a.action, actor: a.actor, target: a.target, tenantId: a.tenantId, ip: a.ip, when: `${ddmmyyyy(a.createdAt, tz)} ${hhmm(a.createdAt, tz)}` })) };
}
void MONTHS;
