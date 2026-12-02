import { DomainError } from './errors';

/** Estoque nunca fica negativo; toda saída gera um movimento. */
export interface StockMovementDraft { productId: string; delta: number; reason: StockReason; ref?: string | null; balanceAfter: number }
export type StockReason = 'sale' | 'adjust' | 'import' | 'return' | 'manual';

export function stockOut(productId: string, current: number, qty: number, reason: StockReason, ref?: string): StockMovementDraft {
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError('VALIDATION', 'Quantidade deve ser um inteiro positivo');
  if (current - qty < 0) throw new DomainError('INSUFFICIENT_STOCK', `Estoque insuficiente: disponível ${current}, pedido ${qty}`, { available: current, requested: qty });
  return { productId, delta: -qty, reason, ref: ref ?? null, balanceAfter: current - qty };
}

export function adjustStock(productId: string, current: number, delta: number, reason: StockReason = 'adjust', ref?: string): StockMovementDraft {
  if (!Number.isInteger(delta) || delta === 0) throw new DomainError('VALIDATION', 'Ajuste deve ser um inteiro diferente de zero');
  if (current + delta < 0) throw new DomainError('INSUFFICIENT_STOCK', `Ajuste deixaria o estoque negativo (${current + delta})`, { available: current, delta });
  return { productId, delta, reason, ref: ref ?? null, balanceAfter: current + delta };
}

export type StockState = 'ok' | 'low' | 'out';
export const LOW_STOCK_THRESHOLD = 5;
export function stockState(qty: number): StockState {
  if (qty <= 0) return 'out';
  if (qty <= LOW_STOCK_THRESHOLD) return 'low';
  return 'ok';
}
export const STOCK_LABEL: Record<StockState, string> = { ok: 'Ok', low: 'Em baixa', out: 'Esgotado' };
