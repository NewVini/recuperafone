import type { Deps, Actor } from '../shared';
import { tenantOf, monthStart, today } from '../shared';
import type * as E from '../../domain/entities';
import { invalid } from '../../domain/errors';
import { formatBRL, formatBRLShort, formatInt } from '../../domain/money';
import { WEEKDAYS_SHORT } from '../../domain/time';

const DAY = 86_400_000;
type Tot = { messages: number; conversations: number; engaged: number; recoveryEntered: number; sales: number; revenueCents: number; aiAnswered: number; firstResponseMsTotal: number; firstResponses: number; handoffs: number };
const zero = (): Tot => ({ messages: 0, conversations: 0, engaged: 0, recoveryEntered: 0, sales: 0, revenueCents: 0, aiAnswered: 0, firstResponseMsTotal: 0, firstResponses: 0, handoffs: 0 });
function sum(rows: E.DailyStats[]): Tot { const t = zero(); for (const r of rows) for (const k of Object.keys(t) as (keyof Tot)[]) t[k] += (r as any)[k] ?? 0; return t; }
const addDays = (day: string, n: number) => new Date(Date.parse(day + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const delta = (cur: number, prev: number) => { if (prev <= 0) return cur > 0 ? '+100%' : '0%'; const v = Math.round(((cur - prev) / prev) * 100); return `${v >= 0 ? '+' : ''}${v}%`; };

export function periodRange(d: Deps, period: string, from?: string, to?: string): { from: string; to: string; days: number } {
  const t = today(d);
  if (period === 'today' || period === 'hoje') return { from: t, to: t, days: 1 };
  if (period === '7d') return { from: addDays(t, -6), to: t, days: 7 };
  if (period === '30d') return { from: addDays(t, -29), to: t, days: 30 };
  if (period === 'custom') {
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw invalid('Período personalizado inválido (use from/to YYYY-MM-DD)');
    const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
    if (days > 366) throw invalid('Período máximo de 366 dias');
    return { from, to, days };
  }
  throw invalid('Período inválido');
}

/** GET /reports/summary?period=today|7d|30d|custom */
export function getSummary(d: Deps, actor: Actor, period = '7d', from?: string, to?: string) {
  const tenantId = tenantOf(actor);
  const r = periodRange(d, period, from, to);
  const rows = d.repos.stats.range(tenantId, r.from, r.to);
  const cur = sum(rows);
  const prev = sum(d.repos.stats.range(tenantId, addDays(r.from, -r.days), addDays(r.from, -1)));
  // gráfico por dia da semana (Seg → Dom)
  const byWd = new Map<number, { messages: number; recovered: number }>();
  for (const row of rows) { const wd = new Date(row.day + 'T12:00:00Z').getUTCDay(); const e = byWd.get(wd) ?? { messages: 0, recovered: 0 }; e.messages += row.messages; e.recovered += row.recoveryEntered; byWd.set(wd, e); }
  const order = [1, 2, 3, 4, 5, 6, 0];
  const max = Math.max(1, ...[...byWd.values()].map((v) => Math.max(v.messages, v.recovered)));
  const scale = Math.max(max, Math.ceil(max / 0.96 / 10) * 10);
  const days = order.filter((wd) => byWd.has(wd) || r.days >= 7).map((wd) => { const v = byWd.get(wd) ?? { messages: 0, recovered: 0 }; return { label: WEEKDAYS_SHORT[wd], messages: v.messages, recovered: v.recovered, r: `${formatInt(v.recovered)} / ${formatInt(v.messages)}`, h1: `${Math.round((v.messages / scale) * 100)}%`, h2: `${Math.round((v.recovered / scale) * 100)}%` }; });
  const peak = days.reduce((a, b) => (b.messages > a.messages ? b : a), days[0] ?? { label: '', messages: 0, recovered: 0 } as any);
  // mesma contagem da tela Filas: clientes que passaram por cada fila no mês
  const counts = d.repos.queues.journeyCounts(tenantId, monthStart(d));
  const todayRow = d.repos.stats.range(tenantId, today(d), today(d))[0];
  return {
    period, range: r,
    raw: cur,
    receita: formatBRLShort(cur.revenueCents), receitaDelta: delta(cur.revenueCents, prev.revenueCents),
    mensagens: formatInt(cur.messages), mensagensDelta: delta(cur.messages, prev.messages),
    conversas: formatInt(cur.recoveryEntered), conversasDelta: delta(cur.recoveryEntered, prev.recoveryEntered), conversasPct: `${pct(cur.recoveryEntered, cur.conversations)}%`,
    vendas: formatInt(cur.sales), vendasDelta: delta(cur.sales, prev.sales),
    taxa: `${pct(cur.sales, cur.recoveryEntered)}%`,
    ticket: cur.sales ? formatBRL(Math.round(cur.revenueCents / cur.sales)) : formatBRL(0),
    funil: { entraram: formatInt(cur.recoveryEntered), responderam: formatInt(cur.engaged), compraram: formatInt(cur.sales), w2: `${pct(cur.engaged, cur.recoveryEntered)}%`, w3: `${pct(cur.sales, cur.recoveryEntered)}%` },
    days, peak: { label: peak?.label, messages: peak?.messages, recovered: peak?.recovered },
    filas: { novos: counts.novos ?? 0, rec: counts.rec ?? 0, antigos: counts.antigos ?? 0, recuperadasHoje: todayRow?.sales ?? 0 },
    // filas montadas no flow builder, na ordem de prioridade, com quantas conversas estão em cada uma
    filasList: d.repos.queues.list(tenantId).filter((q) => q.active).map((q) => ({ key: q.key, name: q.name, color: q.color, count: counts[q.key] ?? 0 })),
    ia: { respondidas: `${pct(cur.aiAnswered, cur.messages)}%`, primeiraResposta: cur.firstResponses ? `${Math.round(cur.firstResponseMsTotal / cur.firstResponses / 1000)} s` : '—' },
  };
}

/** GET /reports/daily?period= */
export function getDaily(d: Deps, actor: Actor, period = '30d', from?: string, to?: string) {
  const tenantId = tenantOf(actor);
  const r = periodRange(d, period, from, to);
  return { range: r, items: d.repos.stats.range(tenantId, r.from, r.to) };
}
