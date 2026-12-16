import type * as E from '../domain/entities';
import { formatBRL, formatBRLShort, formatInt } from '../domain/money';
import { formatIntl, formatLocal, initials } from '../domain/phone';
import { relativeShort, lastInteractionLabel, hhmm, ddmmyyyy, ddmm, dayLabel, TIME } from '../domain/time';
import { RECOVERY_LABELS } from '../domain/recovery';
import { stockState, STOCK_LABEL } from '../domain/inventory';

import type { ConversationListRow } from '../ports';
/** Presenters: entidades → DTOs da API (com rótulos prontos em pt-BR). */
export const QUEUE_TAG: Record<string, string> = { novos: 'Novo', rec: 'Em recuperação', antigos: 'Antigo sem resposta', vip: 'VIP' };
export const SEGMENT_LABEL: Record<string, string> = { rec: 'Recuperado', comp: 'Comprou', emrec: 'Em recuperação', sem: 'Sem compra' };

export function conversationListItem(c: ConversationListRow, now: number, statusLine: string, queues: Map<string, E.Queue>, avatar: string | null = null) {
  // como na lista do WhatsApp: a última mensagem, de qualquer lado
  const last = c.lastText != null ? `${c.lastDirection === 'out_agent' ? 'Você: ' : c.lastDirection === 'out_ai' ? 'IA: ' : ''}${c.lastText}` : c.lastInboundText ?? '';
  return {
    id: c.id, customerId: c.customerId, initials: initials(c.customerName), avatar, name: c.customerName, phone: formatIntl(c.customerPhone),
    time: relativeShort(c.lastMessageAt, now), lastMessage: last, queue: c.queueKey,
    queueLabel: c.queueKey ? (QUEUE_TAG[c.queueKey] ?? queues.get(c.queueKey)?.name ?? c.queueKey) : null,
    queueColor: c.queueKey ? queues.get(c.queueKey)?.color ?? 'var(--mu)' : null,
    recoveryStatus: c.recoveryStatus, recoveryLabel: RECOVERY_LABELS[c.recoveryStatus], sold: c.recoveryStatus === 'recovered',
    status: statusLine, unread: c.unread, assignedTo: c.assignedTo,
  };
}

export function messageDto(m: E.Message, now: number, tz: number, authorName?: string | null, chipLabel?: string | null) {
  let label: string | null = null;
  if (m.direction === 'out_ai') label = m.meta.campaign ? `Disparo · ${String(m.meta.campaignName ?? '').slice(0, 40) || 'loja'}` : m.meta.optOut ? 'Confirmação de saída' : m.meta.followup ? `IA · Follow-up ${m.meta.followup}` : 'IA';
  else if (m.direction === 'out_agent') label = authorName ?? (m.meta.via === 'celular' ? 'Celular da loja' : 'Atendente');
  if (m.direction === 'in' && m.kind === 'audio') label = m.meta.audio && (m.meta.audio as any).transcribed ? 'Áudio transcrito' : 'Áudio';
  return { id: m.id, direction: m.direction, kind: m.kind, text: m.text, time: hhmm(m.createdAt, tz), day: dayLabel(m.createdAt, now, tz), at: m.createdAt, label, meta: m.meta, chip: chipLabel ?? null };
}

export function customerListItem(c: E.Customer, now: number, tz: number, avatar: string | null = null) {
  const last = lastInteractionLabel(c.lastInteractionAt, now, tz);
  return {
    id: c.id, initials: initials(c.name), avatar, name: c.name, phone: formatIntl(c.phone), phoneLocal: formatLocal(c.phone),
    firstSeen: ddmmyyyy(c.firstSeenAt, tz), last, lastWithTopic: c.lastTopic ? `${last} · ${c.lastTopic}` : last,
    segment: c.segment, segmentLabel: SEGMENT_LABEL[c.segment], orders: c.ordersCount,
    ordersLabel: c.ordersCount === 0 && now - c.firstSeenAt < TIME.DAY ? 'novo' : `${c.ordersCount} ${c.ordersCount === 1 ? 'pedido' : 'pedidos'}`,
    totalCents: c.totalSpentCents, total: formatBRL(c.totalSpentCents),
    totalShort: c.totalSpentCents === 0 ? 'R$ 0' : formatBRL(c.totalSpentCents),
  };
}

export function productDto(p: E.Product) {
  const st = stockState(p.stock);
  return { id: p.id, name: p.name, sku: p.sku, priceCents: p.priceCents, price: formatBRL(p.priceCents), stock: p.stock, stockMax: p.stockMax, state: st, stateLabel: STOCK_LABEL[st], sold30d: p.sold30d, fill: Math.max(2, Math.round((p.stock / Math.max(1, p.stockMax)) * 100)) };
}

export function saleDto(s: E.Sale, tz: number) {
  return {
    id: s.id, amountCents: s.amountCents, amount: formatBRL(s.amountCents), items: s.items, recovered: s.recovered, origin: s.origin,
    date: ddmmyyyy(s.createdAt, tz), dateShort: ddmm(s.createdAt, tz), payment: s.paymentMethod ?? '—',
    originLabel: s.recovered ? (s.origin === 'ai' ? 'Recuperada pela IA' : 'Recuperada pela equipe') : (s.origin === 'ai' ? 'IA' : 'Atendente'),
    product: s.items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(', ') || '—', at: s.createdAt,
  };
}

export { formatBRL, formatBRLShort, formatInt };
