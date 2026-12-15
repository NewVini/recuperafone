/**
 * Disparos (regras puras, sem I/O): mensagens para a base de clientes da loja, sempre no ritmo de uma pessoa.
 *
 * O que protege o chip do banimento:
 * - limite de mensagens por dia em cada chip, intervalo aleatório entre uma e outra e pausas maiores a cada lote;
 * - só dentro da janela de horário escolhida (e com a loja aberta), nos dias escolhidos;
 * - cada contato recebe uma das versões da mensagem, com trechos sorteados ({Oi|Olá}) e o nome dele: nunca o mesmo
 *   texto idêntico em sequência;
 * - a mensagem sai pelo chip em que o cliente já conversou com a loja (nunca de um número que ele não conhece);
 * - não vai para quem pediu para sair, para quem só existe no histórico importado do celular, para quem está
 *   conversando agora nem para quem recebeu outro disparo há poucos dias.
 */

export type CampaignStatus = 'draft' | 'running' | 'paused' | 'done' | 'canceled';
export interface CampaignAudience {
  /** segmentos da base (rec, comp, emrec, sem); vazio = todos */
  segments: string[];
  /** filas (chave) em que o cliente está; vazio = todas */
  queues: string[];
  /** etiquetas do cliente (qualquer uma); vazio = todas */
  tags: string[];
  /** chips (id) pelos quais o cliente conversou; vazio = todos */
  chips: string[];
  /** última conversa com a loja: qualquer data, nos últimos N dias ou há mais de N dias */
  lastContact: { kind: 'any' | 'within' | 'over'; days: number };
  /** 'base' = filtros sobre quem já conversou; 'list' = lista CSV enviada pela dona */
  source: 'base' | 'list';
  /** nome do arquivo da lista (só para mostrar) */
  listName: string | null;
  /** a dona confirmou que os contatos da lista aceitaram receber mensagens da loja */
  listConsent: boolean;
}
export interface CampaignPace {
  /** mensagens por dia em cada chip (somando todos os disparos da loja) */
  dailyLimit: number;
  /** janela do dia, em minutos desde a meia-noite (horário da loja) */
  windowStart: number; windowEnd: number;
  /** dias da semana (0 = domingo) */
  days: number[];
  /** intervalo entre uma mensagem e a próxima, em segundos (sorteado a cada envio) */
  gapMinS: number; gapMaxS: number;
  /** não manda para quem recebeu outro disparo há menos de N dias */
  skipRecentDays: number;
}

export const LIMITS = {
  maxMessages: 5, maxMessageChars: 1000, maxDaily: 300, minDaily: 5, minGapS: 45, maxGapS: 3600,
  /** pausa maior a cada 8 a 15 mensagens (5 a 15 minutos) */
  breakEvery: [8, 15] as const, breakMinutes: [5, 15] as const,
};

/** Ritmos prontos (o editor mostra como cartões); "devagar" é o padrão. */
export const PACE_PRESETS: Record<'calmo' | 'devagar' | 'normal', Pick<CampaignPace, 'dailyLimit' | 'gapMinS' | 'gapMaxS'>> = {
  calmo: { dailyLimit: 20, gapMinS: 240, gapMaxS: 600 },
  devagar: { dailyLimit: 40, gapMinS: 120, gapMaxS: 300 },
  normal: { dailyLimit: 80, gapMinS: 60, gapMaxS: 180 },
};
export const DEFAULT_PACE: CampaignPace = { ...PACE_PRESETS.devagar, windowStart: 9 * 60, windowEnd: 18 * 60, days: [1, 2, 3, 4, 5, 6], skipRecentDays: 7 };
export const DEFAULT_AUDIENCE: CampaignAudience = { segments: [], queues: [], tags: [], chips: [], lastContact: { kind: 'any', days: 30 }, source: 'base', listName: null, listConsent: false };

const clampInt = (v: unknown, min: number, max: number, dflt: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt; };
const strList = (v: unknown, max = 50) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && x.length <= 80) as string[])].slice(0, max) : []);

/** Ritmo dentro dos limites seguros (o que vier de fora nunca passa deles). */
export function sanitizePace(p: Partial<CampaignPace> | undefined): CampaignPace {
  const x = { ...DEFAULT_PACE, ...(p ?? {}) };
  const gapMinS = clampInt(x.gapMinS, LIMITS.minGapS, LIMITS.maxGapS, DEFAULT_PACE.gapMinS);
  const windowStart = clampInt(x.windowStart, 0, 23 * 60 + 30, DEFAULT_PACE.windowStart);
  const days = [...new Set((Array.isArray(x.days) ? x.days : DEFAULT_PACE.days).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b);
  return {
    dailyLimit: clampInt(x.dailyLimit, LIMITS.minDaily, LIMITS.maxDaily, DEFAULT_PACE.dailyLimit),
    windowStart, windowEnd: clampInt(x.windowEnd, windowStart + 30, 24 * 60, Math.max(windowStart + 30, DEFAULT_PACE.windowEnd)),
    days: days.length ? days : DEFAULT_PACE.days,
    gapMinS, gapMaxS: clampInt(x.gapMaxS, gapMinS, LIMITS.maxGapS, Math.max(gapMinS, DEFAULT_PACE.gapMaxS)),
    skipRecentDays: clampInt(x.skipRecentDays, 0, 90, DEFAULT_PACE.skipRecentDays),
  };
}
export function sanitizeAudience(a: Partial<CampaignAudience> | undefined): CampaignAudience {
  const lc = a?.lastContact;
  return {
    segments: strList(a?.segments).filter((s) => ['rec', 'comp', 'emrec', 'sem'].includes(s)), queues: strList(a?.queues), tags: strList(a?.tags), chips: strList(a?.chips, 10),
    lastContact: { kind: lc?.kind === 'within' || lc?.kind === 'over' ? lc.kind : 'any', days: clampInt(lc?.days, 1, 3650, 30) },
    source: a?.source === 'list' ? 'list' : 'base',
    listName: typeof a?.listName === 'string' && a.listName.trim() ? a.listName.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120) : null,
    listConsent: a?.listConsent === true,
  };
}

// ---------- lista CSV ----------
export const LIST_LIMITS = { maxRows: 5000, maxNewPerDay: 40 };
const PHONE_COL = /^(telefone|celular|whats(app)?|fone|phone|mobile|n[uú]mero|numero|tel|contato)\b/i;
const NAME_COL = /^(nome|cliente|name|contato nome|raz[aã]o social)\b/i;
/** Linha de uma lista: telefone e nome, achando as colunas pelo cabeçalho (ou pelo conteúdo, sem cabeçalho). */
export function mapContactColumns(rows: string[][]): { header: boolean; phone: number; name: number | null } {
  const head = (rows[0] ?? []).map((c) => c.trim());
  const phone = head.findIndex((c) => PHONE_COL.test(c));
  if (phone >= 0) { const name = head.findIndex((c, i) => i !== phone && NAME_COL.test(c)); return { header: true, phone, name: name >= 0 ? name : null }; }
  // sem cabeçalho: a coluna com mais "cara de telefone" é o telefone; a primeira com letras é o nome
  const sample = rows.slice(0, 20);
  const width = Math.max(0, ...sample.map((r) => r.length));
  let best = 0; let bestScore = -1;
  for (let i = 0; i < width; i++) { const sc = sample.filter((r) => (r[i] ?? '').replace(/\D/g, '').length >= 10).length; if (sc > bestScore) { best = i; bestScore = sc; } }
  const name = [...Array(width).keys()].find((i) => i !== best && sample.some((r) => /\p{L}{2}/u.test(r[i] ?? '')));
  return { header: false, phone: best, name: name ?? null };
}

// ---------- texto ----------
const VAR = /\{\s*(nome|primeiro_nome|primeiro nome|loja)\s*\}/gi;
const firstName = (name: string | null | undefined) => {
  const n = String(name ?? '').trim().split(/\s+/)[0] ?? '';
  // nome que veio do WhatsApp pode ser apelido, emoji ou número: só usa se parecer nome
  return /^[\p{L}][\p{L}'-]{1,24}$/u.test(n) ? n[0]!.toUpperCase() + n.slice(1).toLowerCase() : '';
};

/** Variáveis e trechos sorteados ({Oi|Olá|E aí}). Sem nome, a frase continua natural ("Oi {nome}, tudo bem?" → "Oi, tudo bem?"). */
export function renderMessage(template: string, vars: { name?: string | null; store?: string | null }, rand: () => number = Math.random) {
  let t = template.replace(VAR, (_m, k: string) => (k.toLowerCase() === 'loja' ? String(vars.store ?? '').trim() : firstName(vars.name)));
  // trechos sorteados, de dentro para fora (permite {Oi|Olá {de novo|}})
  for (let i = 0; i < 20 && /\{[^{}]*\|[^{}]*\}/.test(t); i++) t = t.replace(/\{([^{}]*\|[^{}]*)\}/g, (_m, body: string) => { const o = body.split('|'); return o[Math.floor(rand() * o.length)] ?? ''; });
  return t.replace(/[ \t]+([,.!?;:])/g, '$1').replace(/([,;:])(?=[,.!?;:])/g, '').replace(/[ \t]{2,}/g, ' ').replace(/^[ \t,]+/gm, '').trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());
}

const HINTS = ['Se não quiser mais receber essas mensagens, é só responder SAIR.', 'Não quer mais receber? Responda SAIR.', 'Para não receber mais, responda SAIR.'];
export function optOutHint(rand: () => number = Math.random) { return HINTS[Math.floor(rand() * HINTS.length)]!; }

/** Mensagem que vai para um contato: uma das versões, com nome e trechos sorteados (e o aviso de como sair). */
export function composeFor(messages: string[], vars: { name?: string | null; store?: string | null }, hint: boolean, rand: () => number = Math.random) {
  const variant = Math.floor(rand() * messages.length);
  const text = renderMessage(messages[variant] ?? '', vars, rand);
  return { variant, text: hint ? `${text}\n\n${optOutHint(rand)}` : text };
}

/** Problemas da mensagem antes de começar (null = pode disparar). */
export function messageProblems(messages: string[]): string | null {
  if (!messages.length) return 'Escreva a mensagem do disparo';
  if (messages.length > LIMITS.maxMessages) return `No máximo ${LIMITS.maxMessages} versões da mensagem`;
  for (const m of messages) {
    if (!m.trim()) return 'Uma das versões da mensagem está vazia';
    if (m.length > LIMITS.maxMessageChars) return `Cada versão pode ter até ${LIMITS.maxMessageChars} caracteres`;
    if ((m.match(/\{/g) ?? []).length !== (m.match(/\}/g) ?? []).length) return 'Confira as chaves { } da mensagem: alguma ficou aberta';
  }
  return null;
}

/** "SAIR", "parar", "não quero mais receber"…: o cliente não quer mais disparos. */
export function isOptOut(text: string) {
  const t = text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 60) return false;
  return /^(sair|parar|pare|para|stop|cancelar|descadastrar|remover|remove|me remove|me tira( da lista)?|tirar|nao quero( mais)?( receber)?( mensagem| mensagens)?|nao me mande mais|chega)( por favor| pfv| pf)?$/.test(t);
}

// ---------- tempo ----------
const DAY = 86_400_000;
/** Momento em que o disparo pode enviar (o próprio `now` se já pode), pela janela e dias escolhidos. */
export function windowGate(now: number, pace: CampaignPace, tzOffsetMin: number, rand: () => number = Math.random) {
  const local = now + tzOffsetMin * 60_000;
  const midnight = Math.floor(local / DAY) * DAY;
  const minute = Math.floor((local - midnight) / 60_000);
  const dow = new Date(midnight).getUTCDay();
  if (pace.days.includes(dow) && minute >= pace.windowStart && minute < pace.windowEnd) return now;
  // próxima abertura da janela (hoje mais tarde ou num dos próximos dias), com alguns minutos de folga sorteados
  for (let k = 0; k < 8; k++) {
    const day = midnight + k * DAY;
    if (!pace.days.includes(new Date(day).getUTCDay())) continue;
    const start = day + pace.windowStart * 60_000;
    if (start > local) return start - tzOffsetMin * 60_000 + Math.round(rand() * 20) * 60_000;
  }
  return now + DAY;
}
/** Começo do dia (meia-noite no horário da loja), para contar o limite diário. */
export function dayStart(now: number, tzOffsetMin: number) { const local = now + tzOffsetMin * 60_000; return Math.floor(local / DAY) * DAY - tzOffsetMin * 60_000; }

/** Espera até o próximo envio: intervalo sorteado e, a cada lote, uma pausa maior. */
export function nextGap(pace: CampaignPace, sentSinceBreak: number, breakEvery: number, rand: () => number = Math.random) {
  const gap = (pace.gapMinS + rand() * (pace.gapMaxS - pace.gapMinS)) * 1000;
  if (sentSinceBreak < breakEvery) return { ms: Math.round(gap), sentSinceBreak, breakEvery };
  const pause = (LIMITS.breakMinutes[0] + rand() * (LIMITS.breakMinutes[1] - LIMITS.breakMinutes[0])) * 60_000;
  return { ms: Math.round(gap + pause), sentSinceBreak: 0, breakEvery: LIMITS.breakEvery[0] + Math.floor(rand() * (LIMITS.breakEvery[1] - LIMITS.breakEvery[0] + 1)) };
}

/** Quantos dias o disparo leva, mais ou menos (pelo limite diário de cada chip e pelo tamanho da janela). */
export function estimateDays(targets: number, chips: number, pace: CampaignPace) {
  if (targets <= 0) return 0;
  const avgGap = ((pace.gapMinS + pace.gapMaxS) / 2) * 1000 + ((LIMITS.breakMinutes[0] + LIMITS.breakMinutes[1]) / 2) * 60_000 / ((LIMITS.breakEvery[0] + LIMITS.breakEvery[1]) / 2);
  const perWindow = Math.max(1, Math.floor(((pace.windowEnd - pace.windowStart) * 60_000) / avgGap));
  const perDay = Math.min(pace.dailyLimit, perWindow) * Math.max(1, chips);
  const workDays = Math.ceil(targets / perDay);
  // dias sem disparo (domingo, por exemplo) também passam
  return Math.ceil(workDays * (7 / Math.max(1, pace.days.length)));
}
