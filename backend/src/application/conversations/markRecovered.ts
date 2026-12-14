import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit, today } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError, invalid } from '../../domain/errors';
import { transition } from '../../domain/recovery';
import { formatBRL } from '../../domain/money';
import { ddmm } from '../../domain/time';
import { addMessage } from './ops';

export interface MarkRecoveredInput { amountCents: number; items?: { productId: string; qty: number }[]; paymentMethod?: string }

/**
 * POST /conversations/:id/mark-recovered
 * Em UMA transação: valida a transição (State), baixa o estoque de forma atômica (UPDATE condicional),
 * cria a Sale recovered, atualiza cliente/relatório e muda o status para "Recuperado com sucesso".
 */
export function markRecovered(d: Deps, actor: Actor, id: string, input: MarkRecoveredInput) {
  const tenantId = tenantOf(actor);
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 100_000_000) throw invalid('Valor da venda inválido');
  const items = input.items ?? [];
  if (items.length > 20) throw invalid('Itens demais');
  const now = d.clock.now();
  const result = d.uow.transaction(() => {
    const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
    const from = c.recoveryStatus;
    // só conta como recuperada se a conversa esteve em recuperação; senão é venda direta (a conversa fecha como ganha)
    const recovered = from === 'in_recovery' || c.everInRecovery;
    const to = transition(from, 'recovered', { everInRecovery: c.everInRecovery });
    const saleItems: E.SaleItem[] = [];
    let units = 0;
    for (const it of items) {
      if (!Number.isInteger(it.qty) || it.qty <= 0 || it.qty > 1000) throw invalid('Quantidade inválida');
      const p = requireFound(d.repos.products.get(tenantId, it.productId), 'Produto');
      if (!d.repos.products.decrementIfAvailable(tenantId, p.id, it.qty, now)) throw new DomainError('INSUFFICIENT_STOCK', `Estoque insuficiente para ${p.name}: disponível ${p.stock}`, { productId: p.id, available: p.stock });
      const after = d.repos.products.get(tenantId, p.id)!;
      d.repos.products.addMovement({ id: d.ids.next('mov'), tenantId, productId: p.id, delta: -it.qty, reason: 'sale', ref: id, balanceAfter: after.stock, createdAt: now, userId: actor.userId });
      saleItems.push({ productId: p.id, name: p.name, qty: it.qty, unitCents: p.priceCents });
      units += it.qty;
    }
    const assigned = c.assignedTo !== 'ai' && c.assignedTo !== 'waiting' ? d.repos.users.get(c.assignedTo) : null;
    const sale: E.Sale = {
      id: d.ids.next('sale'), tenantId, customerId: c.customerId, conversationId: c.id, amountCents: input.amountCents, items: saleItems,
      origin: c.assignedTo === 'ai' ? 'ai' : 'agent', recovered, fromQueue: c.queueKey, recoveryMs: c.recoveryStartedAt ? now - c.recoveryStartedAt : null,
      agentName: assigned?.name.split(' ')[0] ?? null, createdAt: now, paymentMethod: input.paymentMethod?.slice(0, 30) ?? null,
    };
    d.repos.sales.insert(sale);
    c.recoveryStatus = to; c.everInRecovery = c.everInRecovery || recovered; c.statusNote = null; c.lastMessageAt = now; c.outcome = 'Recuperada';
    if (saleItems[0] && !c.topic) c.topic = saleItems[0].name;
    d.repos.conversations.update(c);
    d.repos.jobs.cancelForConversation(tenantId, c.id);
    const cu = d.repos.customers.get(tenantId, c.customerId)!;
    cu.totalSpentCents += input.amountCents; cu.ordersCount += 1; cu.segment = recovered ? 'rec' : 'comp'; cu.lastInteractionAt = now;
    d.repos.customers.update(cu);
    d.repos.customers.addJourney({ id: d.ids.next('jr'), tenantId, customerId: cu.id, queueKey: recovered ? 'recovered' : 'sale', label: recovered ? 'Venda recuperada' : 'Venda', detail: `${ddmm(now, d.config.tzOffsetMin)} · ${formatBRL(input.amountCents)}`, at: now });
    addMessage(d, c, 'system', 'sale', recovered ? 'Pagamento confirmado · venda recuperada' : 'Pagamento confirmado · venda', { units, amountCents: input.amountCents, saleId: sale.id });
    if (recovered) d.repos.stats.bump(tenantId, today(d), { sales: 1, revenueCents: input.amountCents });
    audit(d, actor, recovered ? 'sale.recovered' : 'sale.direct', c.id, { saleId: sale.id, amountCents: input.amountCents, units });
    return { sale, from, to, items: saleItems };
  });
  d.events.publish({ type: 'SaleRecovered', tenantId, conversationId: id, saleId: result.sale.id, amountCents: input.amountCents, at: now });
  d.events.publish({ type: 'ConversationStatusChanged', tenantId, conversationId: id, from: result.from, to: result.to, at: now });
  for (const it of result.items) d.events.publish({ type: 'StockChanged', tenantId, productId: it.productId, stock: d.repos.products.get(tenantId, it.productId)!.stock, at: now });
  return { saleId: result.sale.id, recoveryStatus: result.to, amount: formatBRL(input.amountCents) };
}
