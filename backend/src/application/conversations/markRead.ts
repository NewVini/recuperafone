import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound } from '../shared';

/** POST /conversations/:id/read */
export function markRead(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
  if (c.unread) { c.unread = 0; d.repos.conversations.update(c); }
  return { ok: true };
}
