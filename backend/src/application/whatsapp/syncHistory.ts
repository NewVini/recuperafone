import type { Deps, Actor } from '../shared';
import { audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { normalizeE164 } from '../../domain/phone';
import { TIME } from '../../domain/time';
import { mirrorMessages, type MirrorItem } from './mirror';
import { queueAvatarRefresh } from './avatars';

/** Quanto do histórico do chip vira conversa no painel. */
export const HISTORY_DAYS = 90;
export const HISTORY_MAX_MESSAGES = 5000;

/**
 * Equaliza o painel com o WhatsApp: traz as conversas que o chip já tinha (o WhatsApp entrega o histórico ao parear).
 * Só leitura do lado do WhatsApp: nada é enviado, marcado como lido nem respondido pela IA, e nada conta como lead.
 * Pode rodar quantas vezes quiser: mensagens já espelhadas são ignoradas.
 */
export async function syncWhatsAppHistory(d: Deps, tenantId: string, actor?: Actor, instanceId?: string | null) {
  const pick = instanceId ? d.repos.instances.get(instanceId) : null;
  const inst = pick && pick.tenantId === tenantId ? pick : d.repos.instances.getByTenant(tenantId);
  if (!inst || inst.status !== 'connected') throw new DomainError('CONFLICT', 'Conecte o chip antes de sincronizar as conversas');
  const empty = { conversations: 0, created: 0, messages: 0, hidden: 0 };
  if (!d.whatsapp.fetchHistory) return empty;
  const now = d.clock.now();
  const h = await d.whatsapp.fetchHistory(inst.instanceName, { since: now - HISTORY_DAYS * TIME.DAY, maxMessages: HISTORY_MAX_MESSAGES });

  const items: MirrorItem[] = [];
  // conversas em que o WhatsApp não revelou o número ("@lid"): não dá para identificar o cliente nem responder
  const hidden = new Set<string>();
  for (const m of h.messages) {
    const phone = m.from ? normalizeE164(m.from) : null;
    if (!phone) { hidden.add(m.chat); continue; }
    items.push({ externalId: m.externalId, phone, fromMe: m.fromMe, at: m.at, text: m.text, kind: m.kind, pushName: m.pushName, jid: m.chat });
  }
  const unread = new Map<string, number>();
  for (const u of h.unread) {
    const phone = u.from ? normalizeE164(u.from) : null;
    if (phone) unread.set(phone, (unread.get(phone) ?? 0) + u.count);
  }

  const r = mirrorMessages(d, tenantId, items, { unread, instanceId: inst.id });
  d.repos.instances.touchSync(inst.id, now);
  const result = { conversations: r.touched.length, created: r.createdConversations, messages: r.added, hidden: hidden.size };
  if (r.added) d.events.publish({ type: 'ConversationsSynced', tenantId, conversations: r.touched.length, messages: r.added, at: now });
  audit(d, actor ?? null, 'whatsapp.synced', inst.id, result, tenantId);
  // fotos de perfil das conversas trazidas (devagar, em segundo plano)
  const phones = [...new Set(items.map((it) => it.phone))];
  queueAvatarRefresh(d, tenantId, phones.map((p) => d.repos.customers.getByPhone(tenantId, p)?.id).filter((id): id is string => !!id));
  d.logger.info('whatsapp history synced', { tenantId, ...result });
  return result;
}

/**
 * Ao conectar o chip o WhatsApp manda o histórico em lotes, e a Evolution leva alguns segundos para gravar:
 * sincroniza algumas vezes depois da conexão (é idempotente).
 */
export function scheduleHistorySync(d: Deps, tenantId: string, instanceId?: string | null) {
  for (const ms of d.config.historySyncDelaysMs ?? []) {
    const t = setTimeout(() => {
      syncWhatsAppHistory(d, tenantId, undefined, instanceId).catch((e) => d.logger.warn('whatsapp history sync failed', { tenantId, err: String(e) }));
    }, ms);
    t.unref?.();
  }
}
