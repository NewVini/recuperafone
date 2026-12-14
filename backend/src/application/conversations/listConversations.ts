import type { Deps, Actor } from '../shared';
import { tagDto } from './tags';
import { tenantOf, monthStart, clampLimit } from '../shared';
import { conversationListItem } from '../presenters';
import { statusLine } from './statusLine';
import { avatarUrl } from '../whatsapp/avatars';
import { scopeFor } from '../team/access';

/** GET /conversations?queue=&status=&q= — lista + contadores das abas (Todas, filas, Em recuperação, Recuperadas). */
export function listConversations(d: Deps, actor: Actor, f: { queue?: string; status?: string; q?: string; cursor?: string; limit?: number; assigned?: string }) {
  const tenantId = tenantOf(actor);
  // atendente: só o que é dele e o que está com a IA ou aguardando nas filas e chips dele
  const scope = scopeFor(d, actor);
  const assigned = (['me', 'ai', 'waiting', 'people'] as const).find((a) => a === f.assigned) ?? null;
  const page = d.repos.conversations.list(tenantId, { queue: f.queue || undefined, status: f.status || undefined, q: f.q?.slice(0, 80) || undefined, cursor: f.cursor, limit: clampLimit(f.limit, 50), scope, assigned, userId: actor.userId });
  const queues = new Map(d.repos.queues.list(tenantId).map((q) => [q.key, q]));
  const users = new Map(d.repos.users.listByTenant(tenantId).map((u) => [u.id, u]));
  const now = d.clock.now();
  const tagsBy = d.repos.tags.forConversations(tenantId, page.items.map((c) => c.id));
  const counts = d.repos.conversations.counts(tenantId, monthStart(d), scope);
  const chips = d.repos.instances.listByTenant(tenantId);
  const chipLabel = new Map(chips.map((i, n) => [i.id, i.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`)]));
  return {
    items: page.items.map((c) => ({ tags: (tagsBy.get(c.id) ?? []).map(tagDto), ...conversationListItem(c, now, statusLine(d, c, users), queues, avatarUrl(d, { id: c.customerId, tenantId, avatarAt: c.customerAvatarAt })),
      // quem atende (IA, aguardando, a própria pessoa ou outra) e por qual chip, quando a loja tem mais de um
      assignee: c.assignedTo === 'ai' ? 'ai' : c.assignedTo === 'waiting' ? 'waiting' : c.assignedTo === actor.userId ? 'me' : 'other',
      assigneeName: c.assignedTo !== 'ai' && c.assignedTo !== 'waiting' ? users.get(c.assignedTo)?.name.split(' ')[0] ?? null : null,
      chip: chips.length > 1 && c.instanceId ? chipLabel.get(c.instanceId) ?? null : null })),
    nextCursor: page.nextCursor,
    // abas da tela de conversas: uma por fila do flow builder (na ordem de prioridade)
    queues: [...queues.values()].filter((q) => q.active).sort((a, b) => a.position - b.position).map((q) => ({ key: q.key, name: q.name, color: q.color, count: counts[q.key] ?? 0 })),
    counts: { all: counts.all ?? 0, novos: counts.novos ?? 0, rec: counts.rec ?? 0, antigos: counts.antigos ?? 0, vip: counts.vip ?? 0, in_recovery: counts.in_recovery ?? 0, recovered: counts.recovered ?? 0,
      // conversas dos últimos 30 dias em que o cliente parou de responder (> 24 h) e não houve venda recuperada
      silent30d: d.repos.conversations.silentSince(tenantId, now - 30 * 86_400_000, now - 86_400_000) },
    // atalhos do atendimento em equipe: minhas, com a IA, aguardando alguém puxar, com outras pessoas
    assignment: d.repos.conversations.assignmentCounts(tenantId, actor.userId, scope),
    team: { multi: d.repos.users.listByTenant(tenantId).filter((u) => !u.disabledAt && (u.role === 'owner' || u.role === 'agent')).length > 1, role: actor.role },
  };
}
