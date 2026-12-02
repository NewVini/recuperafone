/** Utilitários de data/hora puros. O fuso padrão das lojas é America/Fortaleza (UTC-3, sem horário de verão). */
export const DEFAULT_TZ_OFFSET_MIN = -180;
const DAY = 86_400_000;
const HOUR = 3_600_000;
const MIN = 60_000;

export function toLocal(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): Date {
  return new Date(ms + offsetMin * MIN);
}

/** Data local "YYYY-MM-DD" */
export function localDay(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  return toLocal(ms, offsetMin).toISOString().slice(0, 10);
}
export function localMonth(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  return localDay(ms, offsetMin).slice(0, 7);
}
export function hhmm(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  return toLocal(ms, offsetMin).toISOString().slice(11, 16);
}
/** "20/11/2026" */
export function ddmmyyyy(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  const [y, m, d] = localDay(ms, offsetMin).split('-');
  return `${d}/${m}/${y}`;
}
/** "20/11" */
export function ddmm(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  return ddmmyyyy(ms, offsetMin).slice(0, 5);
}
/** Início do dia local em ms UTC */
export function startOfLocalDay(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): number {
  const day = localDay(ms, offsetMin);
  return Date.parse(day + 'T00:00:00Z') - offsetMin * MIN;
}
export function daysBetweenLocal(a: number, b: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): number {
  return Math.round((startOfLocalDay(b, offsetMin) - startOfLocalDay(a, offsetMin)) / DAY);
}
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export function weekdayShort(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  return WEEKDAYS_SHORT[toLocal(ms, offsetMin).getUTCDay()];
}
export function monthLabel(ms: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  const d = toLocal(ms, offsetMin);
  return `${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** Tempo relativo curto usado na lista de conversas: "agora", "2 min", "1 h", "34 d" */
export function relativeShort(ms: number, now: number): string {
  const diff = Math.max(0, now - ms);
  if (diff < MIN) return 'agora';
  if (diff < HOUR) return `${Math.floor(diff / MIN)} min`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h`;
  return `${Math.floor(diff / DAY)} d`;
}

/** Rótulo de última interação: "Agora", "Há 32 min", "Hoje, 11:03", "Ontem", "Há 34 dias" */
export function lastInteractionLabel(ms: number, now: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  const diff = Math.max(0, now - ms);
  if (diff < MIN) return 'Agora';
  const days = daysBetweenLocal(ms, now, offsetMin);
  if (days === 0) return diff < HOUR ? `Há ${Math.floor(diff / MIN)} min` : `Hoje, ${hhmm(ms, offsetMin)}`;
  if (days === 1) return 'Ontem';
  return `Há ${days} dias`;
}

/** Separador de dia no chat: "Hoje", "Ontem" ou "18/11/2026" */
export function dayLabel(ms: number, now: number, offsetMin = DEFAULT_TZ_OFFSET_MIN): string {
  const days = daysBetweenLocal(ms, now, offsetMin);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  return ddmmyyyy(ms, offsetMin);
}

/** Duração humana: "5 h", "1 dia", "36 dias" */
export function durationLabel(ms: number): string {
  if (ms < DAY) return `${Math.max(1, Math.round(ms / HOUR))} h`;
  const d = Math.round(ms / DAY);
  return d === 1 ? '1 dia' : `${d} dias`;
}

export const TIME = { MIN, HOUR, DAY };
