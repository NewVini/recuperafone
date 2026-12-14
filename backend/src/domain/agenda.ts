/**
 * Agenda de reuniões da loja (regras puras): a IA só oferece horários livres de verdade, com a duração certa.
 * Os horários ocupados vêm das agendas ligadas (Google Agenda, Calendly) e das reuniões já marcadas aqui.
 */
/** compromisso ocupado; `meeting` = reunião marcada por aqui (conta no limite por dia) */
export interface Interval { start: number; end: number; meeting?: boolean }

export interface AgendaRules {
  /** a IA oferece horários e marca reuniões */
  enabled: boolean;
  /** duração de cada reunião (min): 1h = 60, 1h30 = 90 */
  durationMin: number;
  /** folga antes e depois de cada compromisso (min) */
  bufferMin: number;
  /** dias da semana com reunião (0 = domingo) */
  days: number[];
  /** janela do dia "HH:MM" */
  start: string; end: string;
  /** pausa (almoço) "HH:MM"; null = sem pausa */
  lunch: { start: string; end: string } | null;
  /** antecedência mínima (min) */
  minNoticeMin: number;
  /** até quantos dias à frente */
  horizonDays: number;
  /** de quanto em quanto tempo começa um horário (min) */
  stepMin: number;
  /** quantas opções a IA oferece de cada vez */
  offer: number;
  /** no máximo N reuniões por dia (null = sem limite) */
  maxPerDay: number | null;
  /** título do evento: {nome} vira o nome do cliente */
  title: string;
  /** link fixo da reunião (Meet, Zoom…) mandado na confirmação */
  link: string;
  /** etiqueta posta na conversa ao marcar (leva para a fila "Reunião marcada", se houver) */
  tagOnBook: string | null;
  /** orientação extra para a IA ao marcar */
  notes: string;
}

export const DEFAULT_AGENDA: AgendaRules = {
  enabled: false, durationMin: 60, bufferMin: 15, days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00',
  lunch: { start: '12:00', end: '13:00' }, minNoticeMin: 120, horizonDays: 14, stepMin: 30, offer: 2, maxPerDay: null,
  title: 'Reunião com {nome}', link: '', tagOnBook: null, notes: '',
};

const MIN = 60_000;
const DAY = 86_400_000;
const clamp = (n: unknown, lo: number, hi: number, dflt: number) => { const v = Math.round(Number(n)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt; };
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const toMin = (hhmm: string) => { const m = HHMM.exec(hhmm); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const fmt = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Normaliza o que veio da tela (valores fora do intervalo voltam para o mais perto possível). */
export function sanitizeAgenda(x: Partial<AgendaRules> | null | undefined): AgendaRules {
  const i = { ...DEFAULT_AGENDA, ...(x ?? {}) };
  const days = [...new Set((Array.isArray(i.days) ? i.days : DEFAULT_AGENDA.days).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b);
  let start = HHMM.test(String(i.start)) ? String(i.start) : DEFAULT_AGENDA.start;
  let end = HHMM.test(String(i.end)) ? String(i.end) : DEFAULT_AGENDA.end;
  if (toMin(end) <= toMin(start)) { start = DEFAULT_AGENDA.start; end = DEFAULT_AGENDA.end; }
  let lunch = i.lunch && HHMM.test(String(i.lunch.start)) && HHMM.test(String(i.lunch.end)) && toMin(i.lunch.end) > toMin(i.lunch.start) ? { start: String(i.lunch.start), end: String(i.lunch.end) } : null;
  if (lunch && (toMin(lunch.end) <= toMin(start) || toMin(lunch.start) >= toMin(end))) lunch = null;
  return {
    enabled: !!i.enabled,
    durationMin: clamp(i.durationMin, 15, 240, 60),
    bufferMin: clamp(i.bufferMin, 0, 120, 15),
    days: days.length ? days : DEFAULT_AGENDA.days,
    start, end, lunch,
    minNoticeMin: clamp(i.minNoticeMin, 0, 7 * 24 * 60, 120),
    horizonDays: clamp(i.horizonDays, 1, 60, 14),
    stepMin: [15, 30, 60].includes(Number(i.stepMin)) ? Number(i.stepMin) : 30,
    offer: clamp(i.offer, 1, 4, 2),
    maxPerDay: i.maxPerDay == null || i.maxPerDay === ('' as any) ? null : clamp(i.maxPerDay, 1, 20, 4),
    title: String(i.title ?? '').trim().slice(0, 80) || DEFAULT_AGENDA.title,
    link: /^https:\/\/\S+$/i.test(String(i.link ?? '').trim()) ? String(i.link).trim().slice(0, 300) : '',
    tagOnBook: i.tagOnBook ? String(i.tagOnBook).slice(0, 60) : null,
    notes: String(i.notes ?? '').trim().slice(0, 280),
  };
}

/** "1h", "1h30", "45 min" */
export function durationLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60); const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

/** Componentes da data no fuso da loja. */
function local(ms: number, tz: number) { const x = new Date(ms + tz * MIN); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), wd: x.getUTCDay(), min: x.getUTCHours() * 60 + x.getUTCMinutes() }; }
/** Meia-noite (UTC) do dia local de `ms`, somando `plusDays`. */
export function localMidnight(ms: number, tz: number, plusDays = 0): number { const l = local(ms, tz); return Date.UTC(l.y, l.m, l.d + plusDays) - tz * MIN; }

/**
 * Horários livres (início de cada reunião) a partir das regras e do que está ocupado.
 * Um horário vale se cabe inteiro na janela do dia, fora da pausa, com a antecedência mínima e sem encostar
 * (respeitando a folga) em nenhum compromisso.
 */
export function freeSlots(r: AgendaRules, busy: Interval[], now: number, tz: number): number[] {
  const dur = r.durationMin * MIN; const buf = r.bufferMin * MIN;
  const earliest = now + r.minNoticeMin * MIN;
  const s0 = toMin(r.start); const e0 = toMin(r.end);
  const out: number[] = [];
  for (let k = 0; k <= r.horizonDays; k++) {
    const mid = localMidnight(now, tz, k);
    if (!r.days.includes(local(mid + 12 * 60 * MIN, tz).wd)) continue;
    const dayBusy = busy.filter((b) => b.end > mid - DAY && b.start < mid + 2 * DAY);
    if (r.maxPerDay != null && dayBusy.filter((b) => b.meeting && b.start >= mid && b.start < mid + DAY).length >= r.maxPerDay) continue;
    for (let m = s0; m + r.durationMin <= e0; m += r.stepMin) {
      const s = mid + m * MIN; const e = s + dur;
      if (s < earliest) continue;
      if (r.lunch && s < mid + toMin(r.lunch.end) * MIN && e > mid + toMin(r.lunch.start) * MIN) continue;
      if (dayBusy.some((b) => s < b.end + buf && e > b.start - buf)) continue;
      out.push(s);
    }
  }
  return out;
}

/** Escolhe as opções a oferecer: a primeira livre e as seguintes em outro período (manhã/tarde) ou outro dia. */
export function pickOffer(slots: number[], n: number, tz: number): number[] {
  if (!slots.length) return [];
  const picked = [slots[0]];
  const period = (s: number) => { const l = local(s, tz); return `${l.y}-${l.m}-${l.d}-${l.min < 12 * 60 ? 'm' : 't'}`; };
  for (const s of slots) {
    if (picked.length >= n) break;
    if (picked.some((p) => period(p) === period(s))) continue;
    picked.push(s);
  }
  for (const s of slots) { if (picked.length >= n) break; if (!picked.includes(s) && picked.every((p) => Math.abs(p - s) >= 2 * 60 * MIN)) picked.push(s); }
  return picked.sort((a, b) => a - b);
}

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WD_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dd = (n: number) => String(n).padStart(2, '0');

/** "16/12" · "ter, 16/12" · "09:00" */
export function dayLabel(ms: number, tz: number): string { const l = local(ms, tz); return `${WD[l.wd]}, ${dd(l.d)}/${dd(l.m + 1)}`; }
export function timeLabel(ms: number, tz: number): string { return fmt(local(ms, tz).min); }
/** "hoje", "amanhã" ou "quinta-feira" + data: "amanhã (ter, 16/12) às 09:00" */
export function slotLabel(ms: number, now: number, tz: number): string {
  const k = Math.round((localMidnight(ms, tz) - localMidnight(now, tz)) / DAY);
  const l = local(ms, tz);
  const rel = k === 0 ? 'hoje' : k === 1 ? 'amanhã' : WD_LONG[l.wd];
  return `${rel} (${dayLabel(ms, tz)}) às ${fmt(l.min)}`;
}
/** "2026-12-16T09:00" (hora local) — o formato que a IA usa para marcar */
export function isoLocal(ms: number, tz: number): string { const l = local(ms, tz); return `${l.y}-${dd(l.m + 1)}-${dd(l.d)}T${fmt(l.min)}`; }
/** Lê "2026-12-16T09:00" (ou com segundos/fuso) como hora local da loja. */
export function parseIsoLocal(v: string, tz: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v ?? '').trim());
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) - tz * MIN;
  return Number.isFinite(ms) ? ms : null;
}

/** Lista curta para a IA: "- ter, 16/12 (amanhã): 09:00, 10:30, 14:00" (até `days` dias e `perDay` horários por dia). */
export function slotsForPrompt(slots: number[], now: number, tz: number, days = 6, perDay = 8): string[] {
  const groups = new Map<number, number[]>();
  for (const s of slots) { const k = localMidnight(s, tz); if (!groups.has(k)) { if (groups.size >= days) break; groups.set(k, []); } groups.get(k)!.push(s); }
  return [...groups.entries()].map(([mid, list]) => {
    const k = Math.round((mid - localMidnight(now, tz)) / DAY);
    const rel = k === 0 ? ' (hoje)' : k === 1 ? ' (amanhã)' : '';
    return `- ${dayLabel(mid + 12 * 60 * MIN, tz)}${rel}: ${list.slice(0, perDay).map((s) => timeLabel(s, tz)).join(', ')}${list.length > perDay ? ` e mais ${list.length - perDay}` : ''}`;
  });
}
