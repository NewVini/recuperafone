import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { TAG_COLORS } from '../../domain/media';
import { applyTagQueues } from './ops';

/** Etiquetas de conversa: a loja cria (nome e cor) e marca as conversas. */
export const tagDto = (t: { id: string; name: string; color: string }) => ({ id: t.id, name: t.name, color: t.color });

/** GET /tags */
export function listTags(d: Deps, actor: Actor) {
  return { items: d.repos.tags.list(tenantOf(actor)).map(tagDto), colors: TAG_COLORS };
}

/** POST /tags — nome único na loja (sem diferenciar maiúsculas), cor da paleta. */
export function createTag(d: Deps, actor: Actor, i: { name: string; color?: string }) {
  const tenantId = tenantOf(actor);
  const name = String(i.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!name) throw invalid('Dê um nome à etiqueta');
  if (d.repos.tags.list(tenantId).some((t) => t.name.toLowerCase() === name.toLowerCase())) throw new DomainError('CONFLICT', 'Já existe uma etiqueta com esse nome');
  if (d.repos.tags.list(tenantId).length >= 50) throw invalid('Limite de 50 etiquetas');
  const color = TAG_COLORS.includes(i.color ?? '') ? i.color! : TAG_COLORS[0];
  const t = { id: d.ids.next('tag'), tenantId, name, color, createdAt: d.clock.now() };
  d.repos.tags.insert(t);
  audit(d, actor, 'tag.create', t.id, { name });
  return tagDto(t);
}

/** DELETE /tags/:id — some de todas as conversas. */
export function deleteTag(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.tags.get(tenantId, id), 'Etiqueta');
  d.repos.tags.delete(tenantId, id);
  audit(d, actor, 'tag.delete', id);
  return { ok: true };
}

/** PUT /conversations/:id/tags — troca as etiquetas da conversa. */
export function setConversationTags(d: Deps, actor: Actor, conversationId: string, tagIds: string[]) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.conversations.get(tenantId, conversationId), 'Conversa');
  const valid = new Set(d.repos.tags.list(tenantId).map((t) => t.id));
  const ids = [...new Set((tagIds ?? []).map(String))].filter((x) => valid.has(x)).slice(0, 10);
  // a etiqueta pode pedir uma fila (Filas e regras: "Etiqueta contém …"): a conversa vai para ela na hora
  const moved = d.uow.transaction(() => {
    d.repos.tags.setForConversation(tenantId, conversationId, ids);
    return applyTagQueues(d, d.repos.conversations.get(tenantId, conversationId)!, actor.name.split(' ')[0]);
  });
  d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId, assignedTo: d.repos.conversations.get(tenantId, conversationId)!.assignedTo, at: d.clock.now(), by: actor.userId });
  if (moved) audit(d, actor, 'conversation.tag_queue', conversationId, { queue: moved.key });
  return { tags: (d.repos.tags.forConversations(tenantId, [conversationId]).get(conversationId) ?? []).map(tagDto), movedTo: moved ? { key: moved.key, name: moved.name } : null };
}
