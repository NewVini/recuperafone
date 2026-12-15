/**
 * Ritmo humano para o WhatsApp (regras puras, sem I/O). Responder instantaneamente, sem "digitando…" e a cada
 * mensagem de uma rajada é o padrão que o WhatsApp associa a robôs e pode levar ao banimento do número.
 */

/** Janela mínima/máxima (ms) de debounce da conversa antes de responder. Pode ser sobrescrita pela loja via env. */
export const DEFAULT_READ_PAUSE_MIN_MS = 20_000;
export const DEFAULT_READ_PAUSE_MAX_MS = 45_000;

/**
 * Pausa antes de "ver" a mensagem e começar a responder: 20 s a 45 s (padrão). O intervalo maior cumpre dois papéis:
 * (1) ritmo humano — pessoa não responde em 3 s cada mensagem; (2) agrupamento de rajadas — se o cliente mandar
 * várias mensagens seguidas, a conversa acumula as mensagens e a IA responde uma vez só (stillLatest derruba os
 * processamentos anteriores), economizando chamadas de LLM.
 */
export function readPauseMs(rand: () => number = Math.random, min = DEFAULT_READ_PAUSE_MIN_MS, max = DEFAULT_READ_PAUSE_MAX_MS) {
  const lo = Math.max(500, min);
  const hi = Math.max(lo, max);
  return Math.round(lo + rand() * (hi - lo));
}

/** Tempo de "digitando…" proporcional ao tamanho da resposta (~18 caracteres/s), entre 2,5 s e 14 s, com variação de ±15%. */
export function typingMs(text: string, rand: () => number = Math.random) {
  const base = 1200 + text.length * 55;
  const jitter = 0.85 + rand() * 0.3;
  return Math.round(Math.min(14_000, Math.max(2500, base * jitter)));
}

/** Mensagens mais antigas que isto (ex.: fila acumulada ao reconectar o chip) não recebem resposta automática. */
export const STALE_INBOUND_MS = 10 * 60_000;
