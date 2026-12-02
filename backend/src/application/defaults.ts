import type * as E from '../domain/entities';

/** Configurações padrão de uma loja nova. */
export function defaultTenantSettings(): E.TenantSettings {
  return {
    hours: { weekdays: '08:00 às 20:00', saturday: '09:00 às 14:00', outOfHours: 'normal' },
    notifications: { venda: true, chip: true, limite: true, resumo: false },
    recovery: { firstFollowupHours: 24, maxAttempts: 3, couponOnSecond: true, humanAfterThird: false },
  };
}

/** Filas da loja. As três "padrão" (isDefault) são criadas no onboarding; a VIP é um exemplo de fila criada pela loja. */
export function defaultQueues(opts: { includeVip?: boolean } = {}): Omit<E.Queue, 'id' | 'tenantId' | 'position'>[] {
  const all: Omit<E.Queue, 'id' | 'tenantId' | 'position'>[] = [
    { key: 'vip', name: 'Clientes VIP', color: 'var(--act)', summary: 'Gastou mais de R$ 500', detail: 'Gastou mais de R$ 500', isDefault: false, active: true, marksRecovery: false,
      conditions: [{ join: 'SE', field: 'total_spent', op: 'gt', value: 'R$ 500' }],
      steps: [{ when: 'Na hora', action: 'assign_agent', what: 'Atribuir a atendente', detail: 'Bia recebe a conversa com resumo da IA' }] },
    { key: 'novos', name: 'Clientes novos', color: 'var(--bl)', summary: 'Chegou nos últimos 7 dias', detail: 'Chegou nos últimos 7 dias e ainda não comprou', isDefault: true, active: true, marksRecovery: false,
      conditions: [{ join: 'SE', field: 'first_seen', op: 'within_last', value: '7 dias' }, { join: 'E', field: 'orders', op: 'eq', value: '0' }],
      steps: [{ when: 'Na hora', action: 'ai_reply', what: 'IA responde', detail: 'Apresenta a loja e tira dúvidas' }, { when: '24 h', action: 'ai_followup', what: 'Follow-up se não responder', detail: 'Lembra do produto que o cliente citou' }] },
    { key: 'rec', name: 'Em recuperação', color: 'var(--or)', summary: 'Parou de responder com intenção de compra', detail: 'Sem resposta há 1 a 3 dias com intenção de compra', isDefault: true, active: true, marksRecovery: true,
      conditions: [{ join: 'SE', field: 'last_customer_reply', op: 'more_than_ago', value: '24 horas' }, { join: 'E', field: 'product_mentioned', op: 'exists', value: 'em estoque' }],
      steps: [{ when: '24 h', action: 'ai_followup', what: 'Follow-up 1', detail: 'Lembra que o produto continua reservado' }, { when: '48 h', action: 'offer_coupon', what: 'Follow-up 2 com cupom', detail: 'Oferece 5% ou frete grátis' }, { when: '72 h', action: 'assign_agent', what: 'Passar para a equipe', detail: 'Atendente decide o próximo passo' }] },
    { key: 'antigos', name: 'Antigos sem resposta', color: 'var(--mu)', summary: 'Última mensagem há mais de 30 dias', detail: 'Última mensagem há mais de 30 dias', isDefault: true, active: true, marksRecovery: false,
      conditions: [{ join: 'SE', field: 'last_customer_reply', op: 'more_than_ago', value: '30 dias' }],
      steps: [{ when: 'Seg 10h', action: 'reactivation', what: 'Campanha de reativação', detail: 'Novidades do estoque ligadas ao histórico' }] },
  ];
  return opts.includeVip ? all : all.filter((q) => q.isDefault);
}
