/**
 * LeadMeter — conta números únicos por tenant e mês e aplica a política de excedente.
 * Lead = cada número novo que conversa com a loja no mês.
 */
export type OveragePolicy = 'charge_extra' | 'pause_ai';

export interface LeadDecisionInput {
  alreadyCountedThisMonth: boolean;
  usedThisMonth: number;
  cap: number | null; // null = sob medida/ilimitado
  policy: OveragePolicy;
  extraCents: number;
}
export interface LeadDecision {
  countAsNewLead: boolean;
  usedAfter: number;
  overCap: boolean;
  aiAllowed: boolean;
  extraChargeCents: number;
  /** 0..1 */
  usage: number;
  warn90: boolean;
}

export function decideLead(i: LeadDecisionInput): LeadDecision {
  const countAsNewLead = !i.alreadyCountedThisMonth;
  const usedAfter = i.usedThisMonth + (countAsNewLead ? 1 : 0);
  const overCap = i.cap != null && usedAfter > i.cap;
  const aiAllowed = !(overCap && i.policy === 'pause_ai');
  const extraChargeCents = overCap && countAsNewLead && i.policy === 'charge_extra' ? i.extraCents : 0;
  const usage = i.cap ? usedAfter / i.cap : 0;
  const warn90 = i.cap != null && countAsNewLead && usedAfter === Math.ceil(i.cap * 0.9);
  return { countAsNewLead, usedAfter, overCap, aiAllowed, extraChargeCents, usage, warn90 };
}

/** Valor da fatura do mês: plano + excedentes cobrados. */
export function invoiceAmount(planCents: number, used: number, cap: number | null, extraCents: number, policy: OveragePolicy): number {
  if (cap == null || used <= cap || policy === 'pause_ai') return planCents;
  return planCents + (used - cap) * extraCents;
}
