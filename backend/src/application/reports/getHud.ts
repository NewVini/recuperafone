import type { Deps, Actor } from '../shared';
import { tenantOf, monthStart, thisMonth } from '../shared';
import type * as E from '../../domain/entities';
import { formatBRL, formatBRLShort, formatInt } from '../../domain/money';
import { hhmm, ddmm, relativeShort } from '../../domain/time';
import { periodRange } from './getSummary';
import { resolveAI } from '../../domain/aiProvider';

const DAY = 86_400_000;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const delta = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur > 0 ? 100 : 0);
const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
type Tot = { messages: number; conversations: number; engaged: number; recoveryEntered: number; sales: number; revenueCents: number; aiAnswered: number; firstResponseMsTotal: number; firstResponses: number; handoffs: number };
const sum = (rows: E.DailyStats[]): Tot => rows.reduce((t, r: any) => { for (const k of Object.keys(t) as (keyof Tot)[]) t[k] += r[k] ?? 0; return t; },
  { messages: 0, conversations: 0, engaged: 0, recoveryEntered: 0, sales: 0, revenueCents: 0, aiAnswered: 0, firstResponseMsTotal: 0, firstResponses: 0, handoffs: 0 } as Tot);
/** "iPhone 15 Pro 256 GB Titânio azul" → "iPhone 15 Pro" */
const modelOf = (name: string) => (name.match(/^(.*?)\s+\d+\s*GB\b/i)?.[1] ?? name).trim();

/**
 * GET /reports/hud?period=today|7d|30d — painel de comando: indicadores com variação, série diária, funil,
 * modelos mais vendidos, origem e pagamento, horários de pico, filas, feed ao vivo, estoque e equipe.
 */
export function getHud(d: Deps, actor: Actor, period = '7d') {
  const tenantId = tenantOf(actor);
  const tz = d.config.tzOffsetMin;
  const r = periodRange(d, period);
  const rows = d.repos.stats.range(tenantId, r.from, r.to);
  const cur = sum(rows);
  const prev = sum(d.repos.stats.range(tenantId, addDays(r.from, -r.days), addDays(r.from, -1)));
  const fromTs = Date.parse(`${r.from}T00:00:00Z`) - tz * 60_000;
  const toTs = Date.parse(`${r.to}T23:59:59Z`) - tz * 60_000;
  const prevFrom = fromTs - r.days * DAY;
  const sales = d.repos.sales.range(tenantId, fromTs, toTs);
  const prevSales = d.repos.sales.range(tenantId, prevFrom, fromTs - 1);
  const totalRevenue = sales.reduce((a, s) => a + s.amountCents, 0);
  const prevTotalRevenue = prevSales.reduce((a, s) => a + s.amountCents, 0);
  const recovered = sales.filter((s) => s.recovered);

  // série diária (preenche dias sem movimento)
  const byDay = new Map(rows.map((x) => [x.day, x]));
  const salesByDay = new Map<string, number>();
  for (const s of sales) { const k = new Date(s.createdAt + tz * 60_000).toISOString().slice(0, 10); salesByDay.set(k, (salesByDay.get(k) ?? 0) + s.amountCents); }
  const series = Array.from({ length: r.days }, (_, i) => {
    const day = addDays(r.from, i); const x: any = byDay.get(day) ?? {};
    return { day, label: `${day.slice(8, 10)}/${day.slice(5, 7)}`, messages: x.messages ?? 0, conversations: x.conversations ?? 0, recovered: x.sales ?? 0, revenueCents: salesByDay.get(day) ?? 0 };
  });

  // modelos mais vendidos
  const models = new Map<string, { units: number; revenueCents: number }>();
  for (const s of sales) for (const it of s.items) {
    const m = modelOf(it.name); const e = models.get(m) ?? { units: 0, revenueCents: 0 };
    e.units += it.qty; e.revenueCents += it.unitCents * it.qty; models.set(m, e);
  }
  const topModels = [...models.entries()].sort((a, b) => b[1].revenueCents - a[1].revenueCents).slice(0, 6)
    .map(([name, v]) => ({ name, units: v.units, revenue: formatBRLShort(v.revenueCents), revenueCents: v.revenueCents }));

  const bucket = (pick: (s: E.Sale) => string) => {
    const m = new Map<string, { n: number; cents: number }>();
    for (const s of sales) { const k = pick(s); const e = m.get(k) ?? { n: 0, cents: 0 }; e.n++; e.cents += s.amountCents; m.set(k, e); }
    return [...m.entries()].sort((a, b) => b[1].cents - a[1].cents).map(([label, v]) => ({ label, count: v.n, pct: pct(v.n, sales.length), revenue: formatBRLShort(v.cents) }));
  };
  const byOrigin = bucket((s) => (s.origin === 'ai' ? 'IA' : 'Equipe'));
  const byPayment = bucket((s) => (/pix/i.test(s.paymentMethod ?? '') ? 'Pix' : /cart/i.test(s.paymentMethod ?? '') ? 'Cartão' : s.paymentMethod || 'Outro'));

  // horários de pico: mensagens recebidas + vendas por hora
  const hours = d.repos.conversations.inboundByHour(tenantId, fromTs, toTs, tz);
  for (const s of sales) hours[new Date(s.createdAt + tz * 60_000).getUTCHours()] += 3;
  const peakHour = hours.indexOf(Math.max(...hours));

  // filas (desenho do flow builder): conversas agora e entradas no mês
  const journeys = d.repos.queues.journeyCounts(tenantId, monthStart(d));
  const open = d.repos.conversations.allOpen(tenantId);
  const queues = d.repos.queues.list(tenantId).filter((q) => q.active).map((q) => ({ key: q.key, name: q.name, color: q.color, open: open.filter((c) => c.queueKey === q.key).length, month: journeys[q.key] ?? 0 }));

  // feed ao vivo: vendas e conversas recentes
  const now = d.clock.now();
  const recentConvs = d.repos.conversations.list(tenantId, { limit: 6 }).items;
  const feed = [
    ...sales.slice(0, 8).map((s) => ({ kind: s.recovered ? 'recovered' : 'sale', at: s.createdAt, title: `${s.customerName.split(' ')[0]} · ${s.items[0] ? modelOf(s.items[0].name) : 'Venda'}`, detail: `${formatBRL(s.amountCents)} · ${s.origin === 'ai' ? 'IA' : s.agentName ?? 'Equipe'}${s.recovered ? ' · recuperada' : ''}` })),
    ...recentConvs.map((c) => ({ kind: 'message', at: c.lastMessageAt, title: c.customerName, detail: (c.lastText ?? c.lastInboundText ?? '').slice(0, 70) })),
  ].sort((a, b) => b.at - a.at).slice(0, 10).map((x) => ({ ...x, time: relativeShort(x.at, now), clock: `${ddmm(x.at, tz)} ${hhmm(x.at, tz)}` }));

  // estoque
  const products = d.repos.products.all(tenantId).filter((p) => p.active !== false);
  const units = products.reduce((a, p) => a + p.stock, 0);
  const stockValue = products.reduce((a, p) => a + p.stock * p.priceCents, 0);
  const low = products.filter((p) => p.stock > 0 && p.stock <= 2).sort((a, b) => a.stock - b.stock).slice(0, 5).map((p) => ({ name: p.name, stock: p.stock }));
  const out = products.filter((p) => p.stock <= 0).length;

  const sub = d.repos.subscriptions.get(tenantId);
  const plan = sub ? d.repos.plans.get(sub.planId) : null;
  const leads = d.repos.stats.leadCount(tenantId, thisMonth(d));
  const team = d.repos.users.listByTenant(tenantId).filter((u) => u.role !== 'platform_admin').map((u: any) => ({ name: u.name.split(' ')[0], sales: u.monthSales ?? 0, conversations: u.monthConversations ?? 0 })).sort((a, b) => b.sales - a.sales);
  const prov = d.repos.ai.getProvider(tenantId);
  const inst = d.repos.instances.getByTenant(tenantId);
  const firstResp = cur.firstResponses ? Math.round(cur.firstResponseMsTotal / cur.firstResponses / 1000) : 0;
  const prevFirstResp = prev.firstResponses ? Math.round(prev.firstResponseMsTotal / prev.firstResponses / 1000) : 0;

  return {
    period: { key: period, from: r.from, to: r.to, days: r.days },
    kpis: {
      recoveredRevenue: { value: cur.revenueCents, label: formatBRLShort(cur.revenueCents), delta: delta(cur.revenueCents, prev.revenueCents) },
      totalRevenue: { value: totalRevenue, label: formatBRLShort(totalRevenue), delta: delta(totalRevenue, prevTotalRevenue) },
      recoveredSales: { value: cur.sales, label: formatInt(cur.sales), delta: delta(cur.sales, prev.sales) },
      recoveryRate: { value: pct(cur.sales, cur.recoveryEntered), delta: Math.round((pct(cur.sales, cur.recoveryEntered) - pct(prev.sales, prev.recoveryEntered)) * 10) / 10 },
      conversations: { value: cur.conversations, label: formatInt(cur.conversations), delta: delta(cur.conversations, prev.conversations) },
      messages: { value: cur.messages, label: formatInt(cur.messages), delta: delta(cur.messages, prev.messages) },
      aiRate: { value: pct(cur.aiAnswered, cur.messages) },
      firstResponse: { value: firstResp, label: firstResp ? `${firstResp} s` : '—', delta: prevFirstResp ? Math.round(((firstResp - prevFirstResp) / prevFirstResp) * 1000) / 10 : 0 },
      ticket: { value: sales.length ? Math.round(totalRevenue / sales.length) : 0, label: formatBRL(sales.length ? Math.round(totalRevenue / sales.length) : 0) },
      handoffs: { value: cur.handoffs },
      leads: { used: leads, cap: plan?.leadCap ?? null, pct: plan?.leadCap ? pct(leads, plan.leadCap) : 0 },
    },
    series,
    funnel: [
      { label: 'Conversas', value: cur.conversations },
      { label: 'Entraram em recuperação', value: cur.recoveryEntered },
      { label: 'Responderam', value: cur.engaged },
      { label: 'Compraram', value: cur.sales },
    ],
    topModels, byOrigin, byPayment,
    hours, peakHour,
    queues, feed,
    stock: { products: products.length, units, value: formatBRLShort(stockValue), low, out },
    team,
    system: { ai: (() => { const e = resolveAI(prov, d.config.aiDefault); return `${e.provider === 'gemini' ? 'Gemini' : e.provider === 'openai_compatible' ? 'OpenAI' : e.provider} · ${e.model}${e.own ? ' · chave própria' : ''}`; })(), chip: inst?.status === 'connected' ? 'online' : 'offline', number: inst?.number ?? null },
  };
}
