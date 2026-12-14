import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import type { LibraryItem } from '../../ports';
import { DomainError, invalid } from '../../domain/errors';
import { addMessage, chipOf } from '../conversations/ops';
import { mediaUrl } from './media';
import { requireConversation } from '../team/access';

/**
 * Galeria de mídia da loja: vídeos, fotos e documentos, cada um com uma descrição. A IA vê a lista (nome + descrição)
 * e envia o que combina com a conversa; as etapas das filas enviam a mídia escolhida com a mensagem escolhida.
 */
export const LIBRARY_MIMES: Record<string, LibraryItem['kind']> = {
  'video/mp4': 'video', 'video/3gpp': 'video', 'video/quicktime': 'video', 'video/webm': 'video',
  'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image',
  'application/pdf': 'document',
};
export const LIBRARY_MAX_BYTES: Record<LibraryItem['kind'], number> = { video: 16_000_000, image: 5_000_000, document: 16_000_000 };
export const LIBRARY_MAX_ITEMS = 60;
const KIND_LABEL: Record<LibraryItem['kind'], string> = { video: 'Vídeo', image: 'Foto', document: 'Documento' };

const ext = (mime: string) => ({ 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' } as Record<string, string>)[mime] ?? 'bin';
const fileName = (i: LibraryItem) => `${i.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'arquivo'}.${ext(i.mime)}`;

export function libraryDto(d: Deps, i: LibraryItem, usedIn: string[] = []) {
  return { id: i.id, kind: i.kind, kindLabel: KIND_LABEL[i.kind], name: i.name, description: i.description, mime: i.mime, size: i.size, aiEnabled: i.aiEnabled, url: mediaUrl(d, 'library', i.tenantId, i.id, i.updatedAt), createdAt: i.createdAt, usedIn };
}
/** Onde cada mídia é usada no fluxograma ("Fila · quando"). */
function usage(d: Deps, tenantId: string) {
  const map = new Map<string, string[]>();
  for (const q of d.repos.queues.list(tenantId)) for (const st of q.steps) {
    if (st.action !== 'send_media' || !st.media) continue;
    map.set(st.media, [...(map.get(st.media) ?? []), `${q.name} · ${st.when}`]);
  }
  return map;
}

/** GET /media-library */
export function listLibrary(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const items = d.repos.media.listLibrary(tenantId);
  const used = usage(d, tenantId);
  return { items: items.map((i) => libraryDto(d, i, used.get(i.id) ?? [])), limits: { video: LIBRARY_MAX_BYTES.video, image: LIBRARY_MAX_BYTES.image, document: LIBRARY_MAX_BYTES.document, items: LIBRARY_MAX_ITEMS }, mimes: Object.keys(LIBRARY_MIMES) };
}

/** POST /media-library — sobe vídeo, foto ou PDF (base64) com nome e descrição. */
export function uploadLibraryItem(d: Deps, actor: Actor, i: { name: string; description?: string; mime: string; dataBase64: string; aiEnabled?: boolean }) {
  const tenantId = tenantOf(actor);
  const mime = String(i.mime).split(';')[0]!.trim().toLowerCase();
  const kind = LIBRARY_MIMES[mime];
  if (!kind) throw invalid('Formato não suportado (use MP4, JPG, PNG, WEBP ou PDF)');
  if (d.repos.media.listLibrary(tenantId).length >= LIBRARY_MAX_ITEMS) throw new DomainError('CONFLICT', `A galeria comporta até ${LIBRARY_MAX_ITEMS} arquivos: apague algum antes`);
  const data = Buffer.from(String(i.dataBase64).replace(/^data:[^,]+,/, ''), 'base64');
  if (!data.length) throw invalid('Arquivo vazio');
  if (data.length > LIBRARY_MAX_BYTES[kind]) throw invalid(`${KIND_LABEL[kind]} maior que ${Math.round(LIBRARY_MAX_BYTES[kind] / 1_000_000)} MB (limite do WhatsApp)`);
  const name = String(i.name ?? '').trim().slice(0, 80);
  if (!name) throw invalid('Dê um nome ao arquivo');
  const now = d.clock.now();
  const item: LibraryItem = { id: d.ids.next('lib'), tenantId, kind, name, description: String(i.description ?? '').trim().slice(0, 600), mime, size: data.length, aiEnabled: i.aiEnabled !== false, createdAt: now, updatedAt: now };
  d.repos.media.addLibraryItem({ ...item, data: new Uint8Array(data) });
  audit(d, actor, 'library.upload', item.id, { kind, size: item.size });
  return libraryDto(d, item);
}

/** PATCH /media-library/:id — nome, descrição e se a IA pode enviar. */
export function updateLibraryItem(d: Deps, actor: Actor, id: string, patch: { name?: string; description?: string; aiEnabled?: boolean }) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.media.listLibrary(tenantId).find((x) => x.id === id), 'Arquivo');
  const name = patch.name === undefined ? undefined : patch.name.trim().slice(0, 80);
  if (name === '') throw invalid('Dê um nome ao arquivo');
  d.repos.media.updateLibraryItem(tenantId, id, { name, description: patch.description?.trim().slice(0, 600), aiEnabled: patch.aiEnabled }, d.clock.now());
  audit(d, actor, 'library.update', id);
  return libraryDto(d, d.repos.media.listLibrary(tenantId).find((x) => x.id === id)!);
}

/** DELETE /media-library/:id — some da galeria; o que já foi enviado continua no WhatsApp do cliente. */
export function deleteLibraryItem(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  requireFound(d.repos.media.listLibrary(tenantId).find((x) => x.id === id), 'Arquivo');
  d.repos.media.deleteLibraryItem(tenantId, id);
  audit(d, actor, 'library.delete', id);
  return { ok: true };
}

/** Lista para o prompt da IA: o que ela pode enviar e quando (pela descrição). */
export function libraryPrompt(d: Deps, tenantId: string): string | null {
  const items = d.repos.media.listLibrary(tenantId).filter((i) => i.aiEnabled);
  if (!items.length) return null;
  return [
    '# Galeria de mídia da loja (envie com a ferramenta send_media quando ajudar o cliente)',
    'Envie no máximo uma mídia por resposta, só quando combinar com o que o cliente pediu ou com o momento da conversa. Não repita uma mídia já enviada nesta conversa.',
    ...items.slice(0, 40).map((i) => `- ${i.id} · ${KIND_LABEL[i.kind]} "${i.name}"${i.description ? `: ${i.description.replace(/\s+/g, ' ')}` : ''}`),
  ].join('\n');
}

/**
 * Envia uma mídia da galeria na conversa (IA, etapa da fila ou equipe), com a mensagem junto como legenda.
 * Sem chip conectado ou sem a mídia: não envia (devolve null).
 */
export async function sendLibraryMedia(d: Deps, tenantId: string, convId: string, mediaId: string, caption: string, by: { direction: 'out_ai' | 'out_agent'; authorId?: string | null; step?: string }) {
  const conv = d.repos.conversations.get(tenantId, convId);
  const item = d.repos.media.getLibraryItem(tenantId, mediaId);
  const inst = conv ? chipOf(d, tenantId, conv.instanceId) : null;
  if (!conv || !item || !inst || inst.status !== 'connected' || !d.whatsapp.sendMedia) return null;
  const cu = d.repos.customers.get(tenantId, conv.customerId);
  if (!cu) return null;
  const text = caption.trim().slice(0, 1000);
  let externalId: string | null = null; let failed = false;
  try { externalId = (await d.whatsapp.sendMedia(inst.instanceName, cu.phone, { kind: item.kind, base64: Buffer.from(item.data).toString('base64'), mime: item.mime, caption: text || undefined, fileName: fileName(item) })).externalId; }
  catch (e) { failed = true; d.logger.error('whatsapp media send failed', { tenantId, err: String(e) }); }
  const msg = d.uow.transaction(() => {
    const c = d.repos.conversations.get(tenantId, convId)!;
    const kind = item.kind === 'image' ? 'image' : item.kind === 'video' ? 'video' : 'document';
    const m = addMessage(d, c, by.direction, kind, text || `[${KIND_LABEL[item.kind]}] ${item.name}`, { libraryId: item.id, libraryName: item.name, ...(by.step ? { step: by.step } : {}), ...(failed ? { failed: true } : {}) }, { externalId, authorId: by.authorId ?? null });
    c.lastMessageAt = m.createdAt; d.repos.conversations.update(c);
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: convId, messageId: msg.id, by: by.direction === 'out_ai' ? 'ai' : 'agent', at: d.clock.now() });
  return failed ? null : msg;
}

/** POST /conversations/:id/library — a equipe envia uma mídia da galeria. */
export async function sendLibraryFromPanel(d: Deps, actor: Actor, convId: string, mediaId: string, caption: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, convId);
  if (actor.role === 'agent' && c.assignedTo !== actor.userId) throw new DomainError('FORBIDDEN', 'Assuma a conversa para enviar');
  requireFound(d.repos.media.listLibrary(tenantId).find((x) => x.id === mediaId), 'Arquivo');
  const inst = chipOf(d, tenantId, c.instanceId);
  if (!inst || inst.status !== 'connected') throw new DomainError('CONFLICT', 'Conecte o WhatsApp para enviar');
  const m = await sendLibraryMedia(d, tenantId, convId, mediaId, caption, { direction: 'out_agent', authorId: actor.userId ?? null });
  if (!m) throw new DomainError('UPSTREAM', 'O WhatsApp não aceitou o arquivo agora: tente de novo');
  audit(d, actor, 'library.send', mediaId, { conversationId: convId });
  return { ok: true, id: m.id };
}
