import { DomainError } from './errors';
import { parseBRL } from './money';
import { TIME } from './time';

/**
 * QueueRuleEngine — puro, sem I/O. Classifica um cliente na primeira fila ativa (por prioridade)
 * cujas condições casam, e planeja a sequência de etapas (atraso → ação).
 */
export type ConditionField = 'total_spent' | 'first_seen' | 'orders' | 'last_customer_reply' | 'product_mentioned' | 'tag' | 'recovery_status' | 'intent' | 'any';
export type ConditionOp = 'gt' | 'lt' | 'eq' | 'within_last' | 'more_than_ago' | 'exists' | 'contains';
export type StepAction = 'ai_reply' | 'ai_followup' | 'offer_coupon' | 'assign_agent' | 'reactivation' | 'send_audio' | 'send_media';

export interface QueueCondition { join: 'SE' | 'E' | 'OU'; field: ConditionField; op: ConditionOp; value: string }
export interface QueueStep { when: string; action: StepAction; what: string; detail: string;
  /** send_media: id da mídia da galeria (a mensagem que vai junto fica em `detail`) */
  media?: string }
export interface QueueDef {
  id: string; key: string; name: string; color: string; summary: string;
  position: number; active: boolean;
  conditions: QueueCondition[]; steps: QueueStep[];
}

export interface CustomerFacts {
  now: number;
  totalSpentCents: number;
  firstSeenAt: number;
  ordersCount: number;
  lastCustomerReplyAt: number | null;
  /** produto citado na conversa e se está em estoque */
  productMentioned: { inStock: boolean } | null;
  tags: string[];
  recoveryStatus: string;
  /** intenções detectadas na conversa (ex.: comprar_celular) */
  intents?: string[];
}

export const FIELD_LABELS: Record<ConditionField, string> = {
  total_spent: 'Total gasto', first_seen: 'Data de chegada', orders: 'Pedidos',
  last_customer_reply: 'Última resposta do cliente', product_mentioned: 'Produto citado',
  tag: 'Etiqueta', recovery_status: 'Status de recuperação', intent: 'Intenção da conversa', any: 'Qualquer cliente',
};
export const OP_LABELS: Record<ConditionOp, string> = {
  gt: 'maior que', lt: 'menor que', eq: 'é igual a', within_last: 'nos últimos',
  more_than_ago: 'há mais de', exists: 'existe', contains: 'contém',
};
export const ACTION_LABELS: Record<StepAction, string> = {
  ai_reply: 'IA responde', ai_followup: 'Follow-up da IA', offer_coupon: 'Oferecer cupom',
  assign_agent: 'Atribuir a atendente', reactivation: 'Campanha de reativação', send_audio: 'Enviar áudio', send_media: 'Enviar mídia da galeria',
};

/** "24 horas" → ms, "7 dias" → ms, "30 min" → ms */
export function parseDuration(v: string): number {
  const m = String(v).trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(min|minutos?|h|horas?|d|dias?)$/);
  if (!m) throw new DomainError('VALIDATION', `Duração inválida: "${v}"`);
  const n = Number(m[1].replace(',', '.'));
  const u = m[2];
  if (u.startsWith('min')) return n * TIME.MIN;
  if (u === 'h' || u.startsWith('hora')) return n * TIME.HOUR;
  return n * TIME.DAY;
}

function numberOf(v: string): number {
  if (/R\$/.test(v) || /,\d{2}$/.test(v)) return parseBRL(v);
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(n)) throw new DomainError('VALIDATION', `Valor numérico inválido: "${v}"`);
  return n;
}

export function evaluateCondition(c: QueueCondition, f: CustomerFacts): boolean {
  switch (c.field) {
    case 'intent': {
      if (c.op === 'eq') return (f.intents ?? []).includes(String(c.value).trim());
      break;
    }
    case 'any': {
      // fila "para todo cliente" (seta direto do início no flow builder)
      if (c.op === 'exists') return true;
      break;
    }
    case 'total_spent': {
      const v = parseBRL(c.value);
      if (c.op === 'gt') return f.totalSpentCents > v;
      if (c.op === 'lt') return f.totalSpentCents < v;
      if (c.op === 'eq') return f.totalSpentCents === v;
      break;
    }
    case 'orders': {
      const v = numberOf(c.value);
      if (c.op === 'gt') return f.ordersCount > v;
      if (c.op === 'lt') return f.ordersCount < v;
      if (c.op === 'eq') return f.ordersCount === v;
      break;
    }
    case 'first_seen': {
      const d = parseDuration(c.value);
      if (c.op === 'within_last') return f.now - f.firstSeenAt <= d;
      if (c.op === 'more_than_ago') return f.now - f.firstSeenAt > d;
      break;
    }
    case 'last_customer_reply': {
      if (f.lastCustomerReplyAt == null) return c.op === 'more_than_ago';
      const d = parseDuration(c.value);
      if (c.op === 'more_than_ago') return f.now - f.lastCustomerReplyAt > d;
      if (c.op === 'within_last') return f.now - f.lastCustomerReplyAt <= d;
      break;
    }
    case 'product_mentioned': {
      if (c.op === 'exists') {
        if (!f.productMentioned) return false;
        return /estoque/i.test(c.value) ? f.productMentioned.inStock : true;
      }
      break;
    }
    case 'tag': {
      // etiqueta da conversa (ou do cliente): "contém" vale para parte do nome; sem diferenciar acento nem maiúscula
      const want = normTag(c.value);
      if (!want) return false;
      if (c.op === 'contains') return f.tags.some((t) => normTag(t).includes(want));
      if (c.op === 'eq') return f.tags.some((t) => normTag(t) === want);
      break;
    }
    case 'recovery_status': {
      if (c.op === 'eq') return f.recoveryStatus === c.value;
      break;
    }
  }
  throw new DomainError('VALIDATION', `Operador "${c.op}" não suportado para "${c.field}"`);
}

/** "Reunião " → "reuniao" (comparação de etiquetas). */
export function normTag(v: unknown): string {
  return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** A fila depende de etiqueta? (a etiqueta posta numa conversa leva a conversa para ela na hora) */
export const usesTag = (q: { conditions: QueueCondition[] }) => q.conditions.some((c) => c.field === 'tag');
/** Fila "de silêncio": condição "Última resposta do cliente há mais de…" (a varredura leva a conversa para ela). */
export const usesSilence = (q: { conditions: QueueCondition[] }) => q.conditions.some((c) => c.field === 'last_customer_reply' && c.op === 'more_than_ago');

/** E tem precedência sobre OU: (a E b) OU (c E d). */
export function matches(conditions: QueueCondition[], f: CustomerFacts): boolean {
  if (!conditions.length) return false;
  const groups: QueueCondition[][] = [[]];
  conditions.forEach((c, i) => {
    if (i > 0 && c.join === 'OU') groups.push([]);
    groups[groups.length - 1].push(c);
  });
  return groups.some((g) => g.every((c) => evaluateCondition(c, f)));
}

export function classify<Q extends QueueDef>(queues: Q[], f: CustomerFacts): Q | null {
  const ordered = [...queues].filter((q) => q.active).sort((a, b) => a.position - b.position);
  for (const q of ordered) if (matches(q.conditions, f)) return q;
  return null;
}

/** Converte "Na hora" | "24 h" | "48 horas" | "Seg 10h" em atraso a partir de enteredAt. */
export function stepDelay(when: string, enteredAt: number, tzOffsetMin = -180): number {
  const w = when.trim().toLowerCase();
  if (w === 'na hora' || w === '0') return 0;
  const wd = w.match(/^(dom|seg|ter|qua|qui|sex|s[áa]b)\s+(\d{1,2})h$/);
  if (wd) {
    const names = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
    const target = names.indexOf(wd[1].replace('á', 'a'));
    const hour = Number(wd[2]);
    const local = new Date(enteredAt + tzOffsetMin * TIME.MIN);
    let days = (target - local.getUTCDay() + 7) % 7;
    const candidate = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, hour) - tzOffsetMin * TIME.MIN;
    if (candidate <= enteredAt) days += 7;
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, hour) - tzOffsetMin * TIME.MIN - enteredAt;
  }
  const m = w.match(/^(\d+)\s*(h|horas?|d|dias?|min)$/);
  if (m) return parseDuration(`${m[1]} ${m[2]}`);
  throw new DomainError('VALIDATION', `Momento da etapa inválido: "${when}"`);
}

export interface PlannedStep { index: number; runAt: number; action: StepAction; label: string; detail: string; media?: string }

export function planSteps(q: QueueDef, enteredAt: number, tzOffsetMin = -180): PlannedStep[] {
  return q.steps.map((s, index) => ({ index, runAt: enteredAt + stepDelay(s.when, enteredAt, tzOffsetMin), action: s.action, label: s.what, detail: s.detail, ...(s.media ? { media: s.media } : {}) }));
}

export function validateQueue(q: Pick<QueueDef, 'name' | 'conditions' | 'steps'>): void {
  if (!q.name || q.name.length > 60) throw new DomainError('VALIDATION', 'Nome da fila obrigatório (até 60 caracteres)');
  if (!q.conditions.length) throw new DomainError('VALIDATION', 'A fila precisa de pelo menos uma condição');
  q.conditions.forEach((c, i) => {
    if (!(c.field in FIELD_LABELS)) throw new DomainError('VALIDATION', `Campo inválido na condição ${i + 1}`);
    if (!(c.op in OP_LABELS)) throw new DomainError('VALIDATION', `Operador inválido na condição ${i + 1}`);
    if (i === 0 && c.join !== 'SE') throw new DomainError('VALIDATION', 'A primeira condição começa com SE');
    if (i > 0 && c.join !== 'E' && c.join !== 'OU') throw new DomainError('VALIDATION', 'Use E ou OU para juntar condições');
    const probe: CustomerFacts = { now: 0, totalSpentCents: 0, firstSeenAt: 0, ordersCount: 0, lastCustomerReplyAt: 0, productMentioned: null, tags: [], recoveryStatus: 'none' };
    evaluateCondition(c, probe);
  });
  q.steps.forEach((s, i) => {
    if (!(s.action in ACTION_LABELS)) throw new DomainError('VALIDATION', `Ação inválida na etapa ${i + 1}`);
    stepDelay(s.when, 0);
  });
}
