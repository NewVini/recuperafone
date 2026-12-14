import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { requireConversation } from '../team/access';
import { hhmm, ddmm } from '../../domain/time';
import { initials } from '../../domain/phone';

/**
 * Anotações internas da conversa (como no Zendesk): cada pessoa da equipe escreve o que combinou, o que falta e o que
 * percebeu. O cliente nunca vê; a IA usa no resumo do cliente. Quem escreveu edita e apaga; a dona também apaga.
 */
export function notesDto(d: Deps, actor: Actor, tenantId: string, conversationId: string) {
  const tz = d.config.tzOffsetMin;
  return d.repos.workspace.notes(tenantId, conversationId).map((n) => ({
    id: n.id, text: n.text, author: n.authorName, initials: initials(n.authorName), mine: n.authorId === actor.userId,
    canEdit: n.authorId === actor.userId, canDelete: n.authorId === actor.userId || actor.role === 'owner',
    when: `${ddmm(n.createdAt, tz)} ${hhmm(n.createdAt, tz)}`, edited: n.updatedAt > n.createdAt,
  }));
}

const clean = (t: string) => {
  const x = String(t ?? '').trim();
  if (!x) throw invalid('Escreva a anotação');
  if (x.length > 2000) throw invalid('Anotação com mais de 2.000 caracteres');
  return x;
};

/** POST /conversations/:id/notes */
export function addConversationNote(d: Deps, actor: Actor, conversationId: string, text: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, conversationId);
  const now = d.clock.now();
  const note = { id: d.ids.next('cnote'), tenantId, conversationId: c.id, authorId: actor.userId ?? null, authorName: actor.name, text: clean(text), createdAt: now, updatedAt: now };
  d.repos.workspace.addNote(note);
  audit(d, actor, 'conversation.note', c.id);
  return { notes: notesDto(d, actor, tenantId, c.id) };
}

function ownNote(d: Deps, actor: Actor, conversationId: string, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, conversationId);
  const n = d.repos.workspace.getNote(tenantId, id);
  if (!n || n.conversationId !== c.id) throw new DomainError('NOT_FOUND', 'Anotação não encontrada');
  return { tenantId, c, n };
}

/** PATCH /conversations/:id/notes/:noteId — só quem escreveu. */
export function updateConversationNote(d: Deps, actor: Actor, conversationId: string, id: string, text: string) {
  const { tenantId, c, n } = ownNote(d, actor, conversationId, id);
  if (n.authorId !== actor.userId) throw new DomainError('FORBIDDEN', 'Só quem escreveu pode editar a anotação');
  d.repos.workspace.updateNote(tenantId, id, clean(text), d.clock.now());
  return { notes: notesDto(d, actor, tenantId, c.id) };
}

/** DELETE /conversations/:id/notes/:noteId — quem escreveu ou a dona. */
export function deleteConversationNote(d: Deps, actor: Actor, conversationId: string, id: string) {
  const { tenantId, c, n } = ownNote(d, actor, conversationId, id);
  if (n.authorId !== actor.userId && actor.role !== 'owner') throw new DomainError('FORBIDDEN', 'Só quem escreveu (ou a dona) pode apagar a anotação');
  d.repos.workspace.deleteNote(tenantId, id);
  audit(d, actor, 'conversation.note_delete', c.id);
  return { notes: notesDto(d, actor, tenantId, c.id) };
}
