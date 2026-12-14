import type { Interval } from '../../domain/agenda';

/**
 * Leitura de agenda no formato iCal (.ics): o "endereço secreto" do Google Agenda, Outlook ou iCloud.
 * Devolve só os horários ocupados (início/fim) dentro de uma janela, com eventos que se repetem (RRULE),
 * exceções (EXDATE), ocorrências alteradas (RECURRENCE-ID) e fusos (TZID). Eventos "livres" (TRANSP:TRANSPARENT) e
 * cancelados não ocupam a agenda.
 */
interface Prop { name: string; params: Record<string, string>; value: string }
interface VEvent { uid: string; start: number; end: number; allDay: boolean; tzid: string | null; rrule: Record<string, string> | null; exdates: number[]; recurrenceId: number | null; transparent: boolean; canceled: boolean }

const MIN = 60_000;
const DAY = 86_400_000;

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function parseLine(line: string): Prop | null {
  // NOME;PARAM=VAL;PARAM="V:AL":VALOR — o primeiro ":" fora de aspas separa o valor
  let q = false; let i = 0;
  for (; i < line.length; i++) { const c = line[i]; if (c === '"') q = !q; else if (c === ':' && !q) break; }
  if (i >= line.length) return null;
  const head = line.slice(0, i); const value = line.slice(i + 1);
  const [name, ...ps] = head.split(';');
  const params: Record<string, string> = {};
  for (const p of ps) { const j = p.indexOf('='); if (j > 0) params[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ''); }
  return { name: name.toUpperCase(), params, value };
}

/** Diferença (ms) entre a hora de parede no fuso e o UTC, no instante `utc`. */
const fmtCache = new Map<string, Intl.DateTimeFormat | null>();
function tzFormatter(tz: string): Intl.DateTimeFormat | null {
  if (!fmtCache.has(tz)) {
    try { fmtCache.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })); }
    catch { fmtCache.set(tz, null); }
  }
  return fmtCache.get(tz)!;
}
function tzOffsetMs(utc: number, tz: string): number | null {
  const f = tzFormatter(tz);
  if (!f) return null;
  const p = Object.fromEntries(f.formatToParts(new Date(utc)).map((x) => [x.type, x.value]));
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
  return wall - Math.floor(utc / 1000) * 1000;
}
/** Hora de parede (componentes tratados como UTC) no fuso `tz` → instante UTC. Fuso desconhecido usa o da loja. */
export function wallToUtc(wall: number, tz: string | null, fallbackOffsetMin: number): number {
  if (tz) {
    const o1 = tzOffsetMs(wall, tz);
    if (o1 != null) { const guess = wall - o1; const o2 = tzOffsetMs(guess, tz) ?? o1; return wall - o2; }
  }
  return wall - fallbackOffsetMin * MIN;
}

/** "20261216T090000Z" | "20261216T090000" | "20261216" → { wall (ms, componentes como UTC), utc?: true, allDay } */
function parseDateValue(v: string): { wall: number; utc: boolean; allDay: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v.trim());
  if (!m) return null;
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0));
  return { wall, utc: !!m[7], allDay: m[4] == null };
}
function toInstant(p: Prop, fallbackOffsetMin: number): { at: number; wall: number; allDay: boolean; tzid: string | null } | null {
  const d = parseDateValue(p.value.split(',')[0]);
  if (!d) return null;
  const tzid = d.utc ? 'UTC' : (p.params.TZID ?? null);
  const at = d.utc ? d.wall : wallToUtc(d.wall, d.allDay ? null : tzid, fallbackOffsetMin);
  return { at, wall: d.wall, allDay: d.allDay || p.params.VALUE === 'DATE', tzid };
}
/** "PT1H30M" | "P1D" → ms */
function parseDuration(v: string): number {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
  if (!m) return 0;
  return ((Number(m[2] ?? 0) * 7 + Number(m[3] ?? 0)) * DAY) + Number(m[4] ?? 0) * 3_600_000 + Number(m[5] ?? 0) * MIN + Number(m[6] ?? 0) * 1000;
}

export function parseIcs(text: string, fallbackOffsetMin: number): VEvent[] {
  const out: VEvent[] = [];
  let cur: Prop[] | null = null; let depth = 0;
  for (const raw of unfold(text)) {
    const line = raw.trimEnd();
    if (!line) continue;
    if (line === 'BEGIN:VEVENT') { cur = []; depth = 0; continue; }
    if (cur && line.startsWith('BEGIN:')) { depth++; continue; } // VALARM etc.
    if (cur && line.startsWith('END:') && depth > 0) { depth--; continue; }
    if (line === 'END:VEVENT' && cur) {
      const get = (n: string) => cur!.find((p) => p.name === n);
      const ds = get('DTSTART'); const st = ds ? toInstant(ds, fallbackOffsetMin) : null;
      if (st) {
        const de = get('DTEND'); const du = get('DURATION');
        const en = de ? toInstant(de, fallbackOffsetMin) : null;
        let end = en ? en.at : du ? st.at + parseDuration(du.value) : st.at + (st.allDay ? DAY : 0);
        if (st.allDay) end = en ? wallToUtc(en.wall, null, fallbackOffsetMin) : wallToUtc(st.wall + DAY, null, fallbackOffsetMin);
        const allDayStart = st.allDay ? wallToUtc(st.wall, null, fallbackOffsetMin) : st.at;
        const rr = get('RRULE');
        const exdates = cur.filter((p) => p.name === 'EXDATE').flatMap((p) => p.value.split(',').map((v) => toInstant({ ...p, value: v }, fallbackOffsetMin)?.at).filter((x): x is number => x != null));
        const rid = get('RECURRENCE-ID');
        out.push({
          uid: get('UID')?.value ?? `ev${out.length}`, start: allDayStart, end: Math.max(end, allDayStart), allDay: st.allDay, tzid: st.allDay ? null : st.tzid,
          rrule: rr ? Object.fromEntries(rr.value.split(';').map((kv) => kv.split('=')).filter((x) => x.length === 2).map(([k, v]) => [k.toUpperCase(), v])) : null,
          exdates, recurrenceId: rid ? toInstant(rid, fallbackOffsetMin)?.at ?? null : null,
          transparent: (get('TRANSP')?.value ?? '').toUpperCase() === 'TRANSPARENT',
          canceled: (get('STATUS')?.value ?? '').toUpperCase() === 'CANCELLED',
        });
      }
      cur = null; continue;
    }
    if (cur && depth === 0) { const p = parseLine(line); if (p) cur.push(p); }
  }
  return out;
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Inícios (UTC) das ocorrências de um evento que se repete, até `to` (no máximo 1000 passos). */
function occurrences(ev: VEvent, to: number, fallbackOffsetMin: number): number[] {
  const r = ev.rrule!;
  const freq = (r.FREQ ?? '').toUpperCase();
  const interval = Math.max(1, Number(r.INTERVAL ?? 1) || 1);
  const count = r.COUNT ? Number(r.COUNT) : Infinity;
  const until = r.UNTIL ? (() => { const d = parseDateValue(r.UNTIL); return d ? (d.utc ? d.wall : wallToUtc(d.wall + (d.allDay ? DAY - 1 : 0), ev.tzid, fallbackOffsetMin)) : Infinity; })() : Infinity;
  // a repetição anda na hora de parede do evento (mantém 09:00 mesmo com horário de verão em outro fuso)
  const tz = ev.allDay ? null : ev.tzid;
  const off = (at: number) => (tz && tz !== 'UTC' ? (tzOffsetMs(at, tz) ?? fallbackOffsetMin * MIN) : tz === 'UTC' ? 0 : fallbackOffsetMin * MIN);
  const wall0 = ev.start + off(ev.start);
  const toUtc = (wall: number) => (tz === 'UTC' ? wall : wallToUtc(wall, tz, fallbackOffsetMin));
  const out: number[] = [];
  let n = 0;
  const push = (wall: number) => { const at = toUtc(wall); if (at < ev.start) return true; if (at > until || n >= count) return false; n++; if (at <= to) out.push(at); return at <= to; };
  const d0 = new Date(wall0);
  const timeOfDay = wall0 - Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate());
  for (let step = 0; step < 1000; step++) {
    if (freq === 'DAILY') { if (!push(wall0 + step * interval * DAY)) break; }
    else if (freq === 'WEEKLY') {
      const days = (r.BYDAY ? r.BYDAY.split(',').map((x) => BYDAY.indexOf(x.slice(-2).toUpperCase())).filter((x) => x >= 0) : [d0.getUTCDay()]).sort((a, b) => a - b);
      const weekStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate() - d0.getUTCDay()) + step * interval * 7 * DAY;
      let go = true;
      for (const wd of days) { if (!(go = push(weekStart + wd * DAY + timeOfDay))) break; }
      if (!go) break;
    } else if (freq === 'MONTHLY') {
      const base = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + step * interval, 1));
      const y = base.getUTCFullYear(); const m = base.getUTCMonth();
      const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      let wall: number | null = null;
      const bd = r.BYDAY ? /^([+-]?\d)?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(r.BYDAY.split(',')[0]) : null;
      if (bd) {
        const wd = BYDAY.indexOf(bd[2].toUpperCase()); const nth = Number(bd[1] ?? 1);
        const hits: number[] = [];
        for (let day = 1; day <= last; day++) if (new Date(Date.UTC(y, m, day)).getUTCDay() === wd) hits.push(day);
        const day = nth > 0 ? hits[nth - 1] : hits[hits.length + nth];
        if (day) wall = Date.UTC(y, m, day) + timeOfDay;
      } else {
        const md = Number(r.BYMONTHDAY ?? d0.getUTCDate());
        const day = md > 0 ? md : last + md + 1;
        if (day >= 1 && day <= last) wall = Date.UTC(y, m, day) + timeOfDay;
      }
      if (wall != null && !push(wall)) break;
    } else if (freq === 'YEARLY') {
      const wall = Date.UTC(d0.getUTCFullYear() + step * interval, d0.getUTCMonth(), d0.getUTCDate()) + timeOfDay;
      if (!push(wall)) break;
    } else { push(wall0); break; }
  }
  return out;
}

/** Horários ocupados entre `from` e `to`. */
export function busyFromIcs(text: string, from: number, to: number, fallbackOffsetMin: number): Interval[] {
  const events = parseIcs(text, fallbackOffsetMin);
  // ocorrências alteradas: a original sai e a nova (com RECURRENCE-ID) entra como evento comum
  const moved = new Map<string, Set<number>>();
  for (const e of events) if (e.recurrenceId != null) { if (!moved.has(e.uid)) moved.set(e.uid, new Set()); moved.get(e.uid)!.add(e.recurrenceId); }
  const out: Interval[] = [];
  for (const e of events) {
    const len = e.end - e.start;
    const starts = e.rrule && e.recurrenceId == null ? occurrences(e, to, fallbackOffsetMin) : [e.start];
    const skip = new Set([...e.exdates, ...(e.recurrenceId == null ? moved.get(e.uid) ?? [] : [])]);
    if (e.transparent || e.canceled) continue;
    for (const s of starts) {
      if (skip.has(s)) continue;
      const end = s + len;
      if (end > from && s < to) out.push({ start: s, end: Math.max(end, s + MIN) });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
