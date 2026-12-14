import type { Deps, Actor } from '../shared';
import { tenantOf, audit, requireFound } from '../shared';
import type * as E from '../../domain/entities';
import type { WhatsAppEvent } from '../../domain/events';
import { DomainError, invalid } from '../../domain/errors';
import { normalizeE164, formatIntl } from '../../domain/phone';
import { addMessage, chipOf } from './ops';
import { requireConversation } from '../team/access';
import { mediaUrl } from '../media/media';

type MsgEv = Extract<WhatsAppEvent, { kind: 'message' }>;

/** Tamanho máximo guardado por tipo (o texto da mensagem fica sempre). */
export const MEDIA_MAX = { audio: 3_000_000, image: 2_000_000, video: 16_000_000, document: 16_000_000, sticker: 1_000_000 };
/** O WhatsApp só deixa apagar para todos por cerca de 2 dias. */
export const DELETE_WINDOW_MS = 48 * 3_600_000;

const baseMime = (m: string) => m.split(';')[0]!.trim().toLowerCase() || 'application/octet-stream';

/** Áudio e foto que chegaram sem o arquivo (webhook sem base64): baixa pelo chip antes de transcrever/ver. */
export async function fillMissingMedia(d: Deps, inst: E.WhatsAppInstance, ev: MsgEv): Promise<void> {
  const need = (ev.audio && !ev.audio.base64) || (ev.image && !ev.image.base64) || (ev.sticker && !ev.sticker.base64);
  if (!need || !d.whatsapp.downloadMedia) return;
  try {
    const r = await d.whatsapp.downloadMedia(inst.instanceName, { id: ev.externalId, remoteJid: ev.remoteJid ?? ev.from, fromMe: ev.fromMe });
    if (!r) return;
    if (ev.audio && !ev.audio.base64 && r.base64.length <= MEDIA_MAX.audio * 1.4) ev.audio.base64 = r.base64;
    if (ev.image && !ev.image.base64 && r.base64.length <= MEDIA_MAX.image * 1.4) ev.image.base64 = r.base64;
    if (ev.sticker && !ev.sticker.base64 && r.base64.length <= MEDIA_MAX.sticker * 1.4) ev.sticker.base64 = r.base64;
  } catch (e) { d.logger.warn('media download failed', { tenantId: inst.tenantId, err: String(e) }); }
}

/** Guarda o áudio/foto da mensagem para ouvir e ver no painel. */
export function storeEventMedia(d: Deps, tenantId: string, messageId: string, ev: MsgEv, now: number) {
  const f = ev.audio?.base64 ? { mime: ev.audio.mimeType, b64: ev.audio.base64, max: MEDIA_MAX.audio }
    : ev.image?.base64 ? { mime: ev.image.mimeType, b64: ev.image.base64, max: MEDIA_MAX.image }
    : ev.sticker?.base64 ? { mime: ev.sticker.mimeType, b64: ev.sticker.base64, max: MEDIA_MAX.sticker } : null;
  if (!f) return;
  try {
    const data = Buffer.from(f.b64, 'base64');
    if (!data.length || data.length > f.max) return;
    d.repos.media.setMessageMedia(tenantId, messageId, { mime: baseMime(f.mime), data: new Uint8Array(data) }, now);
  } catch (e) { d.logger.warn('message media not stored', { tenantId, err: String(e) }); }
}

/**
 * Contatos que o cliente compartilhou: cada número vira cliente no sistema (se ainda não for), para a loja abrir a
 * conversa com um clique. Nada é enviado a eles.
 */
export function saveSharedContacts(d: Deps, tenantId: string, contacts: { name: string; phones: string[] }[], sharedBy: string): { name: string; phone: string | null; customerId: string | null; created: boolean }[] {
  const now = d.clock.now();
  return contacts.slice(0, 10).map((c) => {
    const phone = c.phones.map((p) => normalizeE164(p)).find(Boolean) ?? null;
    if (!phone) return { name: c.name, phone: null, customerId: null, created: false };
    let cu = d.repos.customers.getByPhone(tenantId, phone);
    let created = false;
    if (!cu) {
      cu = { id: d.ids.next('cus'), tenantId, phone, name: c.name.trim().slice(0, 80) || formatIntl(phone), email: null, city: null, tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, firstSeenAt: now, lastInteractionAt: now, lastTopic: null, segment: 'sem', queueKey: null, preferences: null, seq: d.repos.customers.nextSeq(tenantId), aiSuggestion: null, source: `Contato enviado por ${sharedBy}`.slice(0, 120), waJid: null };
      d.repos.customers.insert(cu);
      created = true;
    }
    return { name: c.name, phone, customerId: cu.id, created };
  });
}

/** Texto do cartão de contato (o que a IA e a lista de conversas leem). */
export const contactsText = (list: { name: string; phone: string | null }[]) =>
  `[Contato] ${list.map((c) => `${c.name}${c.phone ? ` · ${formatIntl(c.phone)}` : ''}`).join('; ')}`.slice(0, 4000);

/**
 * Tipo, texto e meta de uma mensagem que só é espelhada (celular da loja, mensagem atrasada): áudio com duração,
 * vídeo e contato, além de texto e foto.
 */
export function mirrorContent(ev: MsgEv): { kind: E.Message['kind']; text: string; meta: Record<string, unknown> } {
  const text = (ev.text ?? (ev.image ? `[Imagem]${ev.image.caption ? ` ${ev.image.caption}` : ''}` : '')).slice(0, 4000);
  if (ev.audio) return { kind: 'audio', text: '[Áudio]', meta: { audio: { mimeType: ev.audio.mimeType, seconds: ev.audio.seconds ?? null, ptt: !!ev.audio.ptt, transcribed: false } } };
  if (ev.video) return { kind: 'video', text: text || '[Vídeo]', meta: { video: { mimeType: ev.video.mimeType, seconds: ev.video.seconds ?? null } } };
  if (ev.sticker) return { kind: 'sticker', text: '[Figurinha]', meta: { sticker: { animated: !!ev.sticker.animated } } };
  if (ev.image) return { kind: 'image', text, meta: {} };
  return { kind: 'text', text, meta: {} };
}

/** O que dá para baixar de novo de uma mensagem sem arquivo guardado. */
export function missingMediaKind(m: E.Message): 'audio' | 'image' | 'video' | 'sticker' | null {
  if (!m.externalId || m.meta.deleted || m.direction === 'system') return null;
  if (m.kind === 'audio' && !m.meta.audioId) return 'audio';
  if (m.kind === 'video') return 'video';
  if (m.kind === 'sticker') return 'sticker';
  if (m.kind === 'image' && !m.meta.productId && !m.meta.libraryId) return 'image';
  // mensagens antigas guardadas só como texto
  if (m.kind === 'text') {
    if (/^\[Áudio\]/.test(m.text)) return 'audio';
    if (/^\[Vídeo\]/.test(m.text)) return 'video';
    if (/^\[Imagem\]/.test(m.text)) return 'image';
    if (/^\[Figurinha\]/.test(m.text)) return 'sticker';
  }
  return null;
}

/**
 * POST /conversations/:id/messages/:mid/media — baixa pelo chip o áudio/foto/vídeo de uma mensagem que ficou sem o
 * arquivo (antes de existir o player, enviada pelo celular da loja, vídeo) e guarda para tocar no painel.
 */
export async function loadMessageMedia(d: Deps, actor: Actor, convId: string, msgId: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, convId);
  const m = d.repos.conversations.getMessage(tenantId, msgId);
  if (!m || m.conversationId !== c.id) throw new DomainError('NOT_FOUND', 'Mensagem não encontrada');
  const kind = missingMediaKind(m);
  if (!kind) throw invalid('Esta mensagem não tem arquivo para carregar');
  const existing = d.repos.media.getMessageMedia(tenantId, m.id);
  const inst = chipOf(d, tenantId, c.instanceId);
  if (!existing) {
    if (!inst || !d.whatsapp.downloadMedia) throw new DomainError('CONFLICT', 'Este chip não consegue buscar arquivos antigos');
    const cu = requireFound(d.repos.customers.get(tenantId, c.customerId), 'Cliente');
    const remoteJid = cu.waJid ?? `${cu.phone.replace(/\D/g, '')}@s.whatsapp.net`;
    let r: { base64: string; mimeType: string } | null = null;
    try { r = await d.whatsapp.downloadMedia(inst.instanceName, { id: m.externalId!, remoteJid, fromMe: m.direction !== 'in' }); }
    catch (e) { d.logger.warn('media reload failed', { tenantId, err: String(e) }); }
    if (!r) throw new DomainError('CONFLICT', 'O WhatsApp não tem mais este arquivo');
    const data = Buffer.from(r.base64, 'base64');
    if (!data.length || data.length > MEDIA_MAX[kind]) throw new DomainError('CONFLICT', 'Arquivo grande demais para guardar');
    d.repos.media.setMessageMedia(tenantId, m.id, { mime: baseMime(r.mimeType), data: new Uint8Array(data) }, d.clock.now());
  }
  // mensagem antiga guardada como texto vira áudio/vídeo/foto de verdade
  if (m.kind === 'text') {
    const meta = { ...m.meta, ...(kind === 'audio' ? { audio: { mimeType: 'audio/ogg', seconds: null, transcribed: false } } : kind === 'video' ? { video: { mimeType: 'video/mp4', seconds: null } } : {}) };
    d.repos.conversations.updateMessage(tenantId, m.id, { kind, meta });
  }
  return { ok: true, url: mediaUrl(d, 'message', tenantId, m.id, m.createdAt), kind };
}

/** Mensagem que a loja pode apagar para todos: enviada (IA ou equipe), com id no WhatsApp, até 48 h. */
export function canDeleteForEveryone(m: E.Message, now: number) {
  return (m.direction === 'out_ai' || m.direction === 'out_agent') && !!m.externalId && !m.meta.deleted && !m.meta.failed && now - m.createdAt < DELETE_WINDOW_MS;
}

/** DELETE /conversations/:id/messages/:mid — "Apagar para todos", como no WhatsApp. */
export async function deleteForEveryone(d: Deps, actor: Actor, convId: string, msgId: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, convId);
  const m = d.repos.conversations.getMessage(tenantId, msgId);
  if (!m || m.conversationId !== c.id) throw new DomainError('NOT_FOUND', 'Mensagem não encontrada');
  if (actor.role === 'agent' && c.assignedTo !== actor.userId) throw new DomainError('FORBIDDEN', 'Só quem está atendendo pode apagar mensagens desta conversa');
  if (m.meta.deleted) return { ok: true, already: true };
  if (m.direction === 'in') throw invalid('Só dá para apagar para todos o que a loja enviou');
  if (!canDeleteForEveryone(m, d.clock.now())) throw new DomainError('CONFLICT', 'O WhatsApp só deixa apagar para todos mensagens enviadas há menos de 2 dias');
  const inst = chipOf(d, tenantId, c.instanceId);
  if (!inst || inst.status !== 'connected' || !d.whatsapp.deleteForEveryone) throw new DomainError('CONFLICT', 'Conecte o WhatsApp para apagar a mensagem');
  const cu = requireFound(d.repos.customers.get(tenantId, c.customerId), 'Cliente');
  const remoteJid = cu.waJid ?? `${cu.phone.replace(/\D/g, '')}@s.whatsapp.net`;
  try { await d.whatsapp.deleteForEveryone(inst.instanceName, { id: m.externalId!, remoteJid, fromMe: true }); }
  catch (e) { throw new DomainError('UPSTREAM', `O WhatsApp não apagou a mensagem: ${(e as Error).message}`.slice(0, 200)); }
  markDeleted(d, tenantId, m, { by: actor.name, byStore: true });
  audit(d, actor, 'message.delete_for_everyone', m.id, { conversationId: c.id });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: c.id, messageId: m.id, by: 'agent', at: d.clock.now() });
  return { ok: true };
}

function markDeleted(d: Deps, tenantId: string, m: E.Message, who: { by: string | null; byStore: boolean }) {
  d.repos.conversations.updateMessage(tenantId, m.id, { meta: { ...m.meta, deleted: { at: d.clock.now(), by: who.by, byStore: who.byStore } } });
}

/** Alguém apagou uma mensagem para todos no WhatsApp (o cliente, ou a loja pelo celular): o painel mostra "apagada". */
export function applyRevoke(d: Deps, tenantId: string, ev: Extract<WhatsAppEvent, { kind: 'revoke' }>) {
  const m = d.repos.conversations.messageByExternalId(tenantId, ev.externalId);
  if (!m || m.meta.deleted) return { kind: 'revoke', changed: false };
  markDeleted(d, tenantId, m, { by: null, byStore: m.direction !== 'in' });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: m.conversationId, messageId: m.id, by: 'system', at: d.clock.now() });
  return { kind: 'revoke', changed: true, conversationId: m.conversationId };
}

/**
 * POST /conversations/:id/messages/:mid/contacts/:n/open — abre a conversa com o contato que o cliente mandou
 * (cria o cliente se faltar e a conversa, atribuída a quem clicou). Devolve o id para o painel navegar.
 */
export function openSharedContact(d: Deps, actor: Actor, convId: string, msgId: string, index: number) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, convId);
  const m = d.repos.conversations.getMessage(tenantId, msgId);
  if (!m || m.conversationId !== c.id) throw new DomainError('NOT_FOUND', 'Mensagem não encontrada');
  const list = Array.isArray(m.meta.contacts) ? m.meta.contacts as { name: string; phone: string | null; customerId: string | null }[] : [];
  const item = list[index];
  if (!item?.phone) throw invalid('Este contato não tem número de WhatsApp');
  const from = d.repos.customers.get(tenantId, c.customerId);
  return d.uow.transaction(() => {
    const now = d.clock.now();
    let cu = (item.customerId ? d.repos.customers.get(tenantId, item.customerId) : null) ?? d.repos.customers.getByPhone(tenantId, item.phone!);
    if (!cu) {
      cu = { id: d.ids.next('cus'), tenantId, phone: item.phone!, name: item.name.slice(0, 80) || formatIntl(item.phone!), email: null, city: null, tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, firstSeenAt: now, lastInteractionAt: now, lastTopic: null, segment: 'sem', queueKey: null, preferences: null, seq: d.repos.customers.nextSeq(tenantId), aiSuggestion: null, source: `Contato enviado por ${from?.name ?? 'cliente'}`.slice(0, 120), waJid: null };
      d.repos.customers.insert(cu);
    }
    const open = d.repos.conversations.openByCustomer(tenantId, cu.id);
    if (open) return { conversationId: open.id, customerId: cu.id, created: false };
    // conversa nova começada pela loja: fica com quem clicou e fora das automações até o contato responder
    const conv: E.Conversation = { id: d.ids.next('c'), tenantId, customerId: cu.id, queueKey: null, assignedTo: actor.userId ?? 'waiting', recoveryStatus: 'none', everInRecovery: false, unread: 0, lastMessageAt: now, lastInboundAt: null, lastInboundText: null, closedAt: null, productId: null, createdAt: now, statusNote: null, topic: null, outcome: null, queueEnteredAt: null, recoveryStartedAt: null, importedAt: now, instanceId: c.instanceId ?? null };
    d.repos.conversations.insert(conv);
    addMessage(d, conv, 'system', 'notice', `${actor.name} abriu a conversa a partir do contato enviado por ${from?.name ?? 'um cliente'}`);
    audit(d, actor, 'conversation.open_from_contact', conv.id, { from: c.id });
    d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: conv.id, assignedTo: conv.assignedTo, at: now, by: actor.userId });
    return { conversationId: conv.id, customerId: cu.id, created: true };
  });
}
