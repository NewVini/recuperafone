/** Erro de domínio com código estável, mapeado para HTTP na camada de infraestrutura. */
export type ErrorCode =
  | 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'FORBIDDEN' | 'UNAUTHORIZED'
  | 'INVALID_TRANSITION' | 'INSUFFICIENT_STOCK' | 'RATE_LIMITED' | 'LOCKED'
  | 'PAYLOAD_TOO_LARGE' | 'UNSUPPORTED_MEDIA_TYPE' | 'BAD_SIGNATURE' | 'REPLAY'
  | 'PLAN_LIMIT' | 'SUSPENDED' | 'INTERNAL' | 'UPSTREAM';

export class DomainError extends Error {
  constructor(public readonly code: ErrorCode, message: string, public readonly details?: unknown) {
    super(message);
    this.name = 'DomainError';
  }
}

export const notFound = (what: string) => new DomainError('NOT_FOUND', `${what} não encontrado(a)`);
export const invalid = (message: string, details?: unknown) => new DomainError('VALIDATION', message, details);
