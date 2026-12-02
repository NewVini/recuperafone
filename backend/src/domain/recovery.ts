import { DomainError } from './errors';

/**
 * Status de recuperação da conversa (padrão State).
 *  none → in_recovery (regra de fila ou manual)
 *  in_recovery → recovered (venda confirmada)
 *  none → recovered: venda direta (conta como venda, não como recuperação)
 * A venda só conta como "recuperada" se a conversa esteve em recuperação.
 */
export type RecoveryStatus = 'none' | 'in_recovery' | 'recovered';

export const RECOVERY_LABELS: Record<RecoveryStatus, string> = {
  none: 'Sem recuperação',
  in_recovery: 'Em recuperação',
  recovered: 'Recuperado com sucesso',
};

export interface RecoveryContext { everInRecovery: boolean }

interface RecoveryState {
  readonly status: RecoveryStatus;
  startRecovery(ctx: RecoveryContext): RecoveryStatus;
  confirmRecoveredSale(ctx: RecoveryContext): RecoveryStatus;
}

const invalidT = (from: RecoveryStatus, to: RecoveryStatus, why: string) =>
  new DomainError('INVALID_TRANSITION', `Transição inválida: ${RECOVERY_LABELS[from]} → ${RECOVERY_LABELS[to]}. ${why}`, { from, to });

const NoneState: RecoveryState = {
  status: 'none',
  startRecovery: () => 'in_recovery',
  // venda direta (a conversa nunca esteve em recuperação) também fecha a conversa como ganha
  confirmRecoveredSale: () => 'recovered',
};
const InRecoveryState: RecoveryState = {
  status: 'in_recovery',
  startRecovery: () => { throw invalidT('in_recovery', 'in_recovery', 'A conversa já está em recuperação.'); },
  confirmRecoveredSale: () => 'recovered',
};
const RecoveredState: RecoveryState = {
  status: 'recovered',
  startRecovery: () => { throw invalidT('recovered', 'in_recovery', 'A venda já foi recuperada.'); },
  confirmRecoveredSale: () => { throw invalidT('recovered', 'recovered', 'A venda já foi marcada como recuperada.'); },
};

const STATES: Record<RecoveryStatus, RecoveryState> = { none: NoneState, in_recovery: InRecoveryState, recovered: RecoveredState };

export function recoveryState(status: RecoveryStatus): RecoveryState {
  const s = STATES[status];
  if (!s) throw new DomainError('VALIDATION', `Status desconhecido: ${status}`);
  return s;
}

/** Aplica uma transição pedida e devolve o novo status (lança INVALID_TRANSITION se não for permitida). */
export function transition(current: RecoveryStatus, target: RecoveryStatus, ctx: RecoveryContext): RecoveryStatus {
  const st = recoveryState(current);
  if (target === 'in_recovery') return st.startRecovery(ctx);
  if (target === 'recovered') return st.confirmRecoveredSale(ctx);
  throw invalidT(current, target, 'Não é possível voltar para "sem recuperação".');
}

export function canTransition(current: RecoveryStatus, target: RecoveryStatus, ctx: RecoveryContext): boolean {
  try { transition(current, target, ctx); return true; } catch { return false; }
}

/** Uma venda é "recuperada" se a conversa está (ou esteve) em recuperação. */
export function isRecoveredSale(current: RecoveryStatus, ctx: RecoveryContext): boolean {
  return current === 'in_recovery' || (current === 'none' && ctx.everInRecovery);
}
