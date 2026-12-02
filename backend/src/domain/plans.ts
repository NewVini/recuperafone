export interface Plan { id: string; name: string; leadCap: number | null; priceCents: number | null; extraCents: number; position: number; description: string }

export const DEFAULT_PLANS: Plan[] = [
  { id: 'start', name: 'Start', leadCap: 300, priceCents: 9700, extraCents: 40, position: 1, description: 'Para quem está começando a vender pelo WhatsApp.' },
  { id: 'cresc', name: 'Crescimento', leadCap: 1000, priceCents: 24700, extraCents: 35, position: 2, description: 'Filas personalizadas, cupons automáticos e 3 atendentes.' },
  { id: 'escala', name: 'Escala', leadCap: 3000, priceCents: 59700, extraCents: 30, position: 3, description: 'Até 3 chips, API e atendentes ilimitados.' },
  { id: 'custom', name: 'Sob medida', leadCap: null, priceCents: null, extraCents: 0, position: 4, description: 'Várias lojas, SLA dedicado e implantação assistida.' },
];

/** Recomenda o menor plano cuja franquia cobre os leads estimados. */
export function recommendPlan(estimatedLeads: number, plans: Plan[] = DEFAULT_PLANS): Plan {
  const sorted = plans.filter((p) => p.leadCap != null).sort((a, b) => a.position - b.position);
  return sorted.find((p) => estimatedLeads <= (p.leadCap as number)) ?? sorted[sorted.length - 1];
}
