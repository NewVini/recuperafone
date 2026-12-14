import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { addMessage, chipOf } from './ops';
import { messageDto } from '../presenters';
import { requireConversation } from '../team/access';
import { assumeConversation } from './assumeConversation';
import { mediaUrl } from '../media/media';

/** Formatos que os navegadores gravam (Chrome/Edge: webm; Firefox: ogg; Safari: mp4). */
const RECORD_MIMES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav', 'audio/x-m4a'];
export const AGENT_AUDIO_MAX = 3_000_000;
export const AGENT_AUDIO_MAX_MS = 5 * 60_000;

/**
 * POST /conversations/:id/audio — o atendente grava no painel e envia como mensagem de voz (como no WhatsApp Web).
 * O arquivo fica guardado para ouvir na conversa; o WhatsApp recebe como áudio de voz.
 */
export async function sendAgentAudio(d: Deps, actor: Actor, id: string, i: { mime: string; dataBase64: string; durationMs?: number }) {
  const tenantId = tenantOf(actor);
  let c = requireConversation(d, actor, id);
  const mime = String(i.mime ?? '').split(';')[0]!.trim().toLowerCase();
  if (!RECORD_MIMES.includes(mime)) throw invalid('Formato de áudio não suportado');
  const data = Buffer.from(String(i.dataBase64 ?? '').replace(/^data:[^,]+,/, ''), 'base64');
  if (data.length < 200) throw invalid('Áudio vazio: grave de novo');
  if (data.length > AGENT_AUDIO_MAX) throw invalid('Áudio longo demais (até 5 minutos)');
  const durationMs = Math.max(0, Math.min(AGENT_AUDIO_MAX_MS, Math.round(Number(i.durationMs) || 0)));
  // quem grava numa conversa da IA ou da espera passa a ser o dono dela (como ao escrever)
  if (actor.role === 'agent' && (c.assignedTo === 'ai' || c.assignedTo === 'waiting')) { assumeConversation(d, actor, id); c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa'); }
  const inst = chipOf(d, tenantId, c.instanceId);
  if (!inst || inst.status !== 'connected') throw new DomainError('CONFLICT', 'Conecte o WhatsApp para enviar áudio');
  if (!d.whatsapp.sendAudio) throw new DomainError('CONFLICT', 'Este chip não envia áudio');
  const cu = requireFound(d.repos.customers.get(tenantId, c.customerId), 'Cliente');
  let externalId: string | null = null; let failed = false;
  // a pessoa já gravou: sai na hora (sem "gravando áudio…" de mentira)
  try { externalId = (await d.whatsapp.sendAudio(inst.instanceName, cu.phone, data.toString('base64'), { recordingMs: 0 })).externalId; }
  catch (e) { failed = true; d.logger.error('agent audio send failed', { tenantId, err: String(e) }); }
  const m = d.uow.transaction(() => {
    const fresh = d.repos.conversations.get(tenantId, c.id)!;
    const msg = addMessage(d, fresh, 'out_agent', 'audio', '[Áudio]', { audio: { mimeType: mime, seconds: durationMs ? Math.round(durationMs / 1000) : null, transcribed: false }, via: 'painel', ...(failed ? { failed: true } : {}) }, { externalId, authorId: actor.userId ?? null });
    fresh.lastMessageAt = msg.createdAt; d.repos.conversations.update(fresh);
    d.repos.instances.upsert({ ...inst, msgsToday: inst.msgsToday + 1 });
    d.repos.media.setMessageMedia(tenantId, msg.id, { mime, data: new Uint8Array(data) }, msg.createdAt);
    return msg;
  });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId: c.id, messageId: m.id, by: 'agent', at: m.createdAt });
  audit(d, actor, 'conversation.audio', id, { failed });
  if (failed) throw new DomainError('UPSTREAM', 'O WhatsApp não aceitou o áudio agora: ele ficou na conversa marcado com falha');
  return { ...messageDto(m, d.clock.now(), d.config.tzOffsetMin, actor.name.split(' ')[0]), audioUrl: mediaUrl(d, 'message', tenantId, m.id, m.createdAt) };
}
