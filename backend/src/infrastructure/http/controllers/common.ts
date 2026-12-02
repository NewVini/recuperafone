import type { Ctx } from '../router';
import type { Actor } from '../../../application/shared';
import { DomainError } from '../../../domain/errors';

export function actorOf(ctx: Ctx): Actor {
  if (!ctx.actor) throw new DomainError('UNAUTHORIZED', 'Não autenticado');
  return ctx.actor;
}
export const q = (ctx: Ctx, k: string) => ctx.query.get(k) ?? undefined;
export const OWNER_AGENT = ['owner', 'agent'] as const;
export const OWNER = ['owner'] as const;
export const ADMIN = ['platform_admin'] as const;
