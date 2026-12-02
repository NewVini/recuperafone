/**
 * Ritmo humano para o WhatsApp (regras puras, sem I/O). Responder instantaneamente, sem "digitando…" e a cada
 * mensagem de uma rajada é o padrão que o WhatsApp associa a robôs e pode levar ao banimento do número.
 */

/** Pausa antes de "ver" a mensagem e começar a responder: 2,5 s a 6 s. */
export function readPauseMs(rand: () => number = Math.random) {
  return Math.round(2500 + rand() * 3500);
}

/** Tempo de "digitando…" proporcional ao tamanho da resposta (~18 caracteres/s), entre 2,5 s e 14 s, com variação de ±15%. */
export function typingMs(text: string, rand: () => number = Math.random) {
  const base = 1200 + text.length * 55;
  const jitter = 0.85 + rand() * 0.3;
  return Math.round(Math.min(14_000, Math.max(2500, base * jitter)));
}

/** Mensagens mais antigas que isto (ex.: fila acumulada ao reconectar o chip) não recebem resposta automática. */
export const STALE_INBOUND_MS = 10 * 60_000;
