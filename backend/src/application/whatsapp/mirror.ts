import type { Deps } from '../shared';
import type * as E from '../../domain/entities';
import { formatIntl } from '../../domain/phone';
import { addMessage } from '../conversations/ops';

/** Mensagem que já aconteceu no WhatsApp e só precisa aparecer no painel. `phone` em E.164. */
export interface MirrorItem { externalId: string; phone: string; fromMe: boolean; at: number; text: string; kind: E.Message['kind']; pushName?: string;
  /** dados extras da mensagem (áudio com duração, vídeo, contatos) */
  meta?: Record<string, unknown>;
  /** id da conversa no WhatsApp ("<id>@lid" quando o número é oculto): usado para buscar a foto de perfil */
  jid?: string }

export interface MirrorResult {
  /** conversas que receberam mensagem nova, na ordem em que foram espelhadas */
  touched: { conversationId: string; customerId: string; lastMessageId: string }[];
  added: number;
  createdConversations: number;
}

/**
 * Espelha no painel o que aconteceu fora do sistema: histórico do chip, mensagens enviadas pelo celular da loja,
 * mensagens atrasadas e contatos fora da lista de teste. Nada aqui fala com o cliente: sem IA, sem lead (cobrança),
 * sem fila/follow-up e sem tique azul. Conversa criada aqui nasce com `importedAt`, fora das automações até o cliente
 * escrever de novo. Idempotente pelo id da mensagem no WhatsApp.
 *
 * `unread`: não lidas que o WhatsApp informou (só para conversa criada agora). `countUnread`: soma as recebidas.
 */
export function mirrorMessages(d: Deps, tenantId: string, items: MirrorItem[], opts: { unread?: Map<string, number>; countUnread?: boolean; instanceId?: string | null } = {}): MirrorResult {
  const now = d.clock.now();
  const byPhone = new Map<string, MirrorItem[]>();
  for (const it of items) byPhone.set(it.phone, [...(byPhone.get(it.phone) ?? []), it]);
  // da conversa mais antiga para a mais recente: a lista do painel fica na mesma ordem do WhatsApp
  const groups = [...byPhone.entries()]
    .map(([phone, list]) => ({ phone, list: [...list].sort((a, b) => a.at - b.at) }))
    .sort((a, b) => a.list[a.list.length - 1].at - b.list[b.list.length - 1].at);
  const out: MirrorResult = { touched: [], added: 0, createdConversations: 0 };

  for (const { phone, list } of groups) {
    d.uow.transaction(() => {
      const seen = new Set<string>();
      const fresh = list.filter((it) => !seen.has(it.externalId) && seen.add(it.externalId) && !d.repos.conversations.messageByExternalId(tenantId, it.externalId));
      const waJid = list.find((it) => it.jid?.endsWith('@lid'))?.jid ?? list.find((it) => it.jid)?.jid ?? null;
      if (!fresh.length) {
        // nada novo, mas guarda o "@lid" de quem já existe (é por ele que a foto de perfil vem)
        const known = waJid?.endsWith('@lid') ? d.repos.customers.getByPhone(tenantId, phone) : null;
        if (known && known.waJid !== waJid) d.repos.customers.update({ ...known, waJid });
        return;
      }
      const first = fresh[0];
      const last = fresh[fresh.length - 1];
      const pushName = [...fresh].reverse().find((it) => !it.fromMe && it.pushName)?.pushName;

      let customer = d.repos.customers.getByPhone(tenantId, phone);
      if (!customer) {
        customer = { id: d.ids.next('cus'), tenantId, phone, name: pushName?.slice(0, 80) || formatIntl(phone), email: null, city: null, tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, firstSeenAt: first.at, lastInteractionAt: last.at, lastTopic: null, segment: 'sem', queueKey: null, preferences: null, seq: d.repos.customers.nextSeq(tenantId), aiSuggestion: null, source: 'WhatsApp', waJid };
        d.repos.customers.insert(customer);
      } else if (last.at > customer.lastInteractionAt || (waJid?.endsWith('@lid') && customer.waJid !== waJid)) {
        customer = { ...customer, lastInteractionAt: Math.max(customer.lastInteractionAt, last.at), waJid: waJid ?? customer.waJid };
        d.repos.customers.update(customer);
      }

      let conv = d.repos.conversations.openByCustomer(tenantId, customer.id);
      const created = !conv;
      if (!conv) {
        conv = { id: d.ids.next('c'), tenantId, customerId: customer.id, queueKey: null, assignedTo: 'ai', recoveryStatus: 'none', everInRecovery: false, unread: 0, lastMessageAt: last.at, lastInboundAt: null, lastInboundText: null, closedAt: null, productId: null, createdAt: first.at, statusNote: null, topic: null, outcome: null, queueEnteredAt: null, recoveryStartedAt: null, importedAt: now, instanceId: opts.instanceId ?? null };
        d.repos.conversations.insert(conv);
        out.createdConversations++;
      }

      let lastMsg: E.Message | null = null;
      let inbound = 0;
      for (const it of fresh) {
        lastMsg = addMessage(d, conv, it.fromMe ? 'out_agent' : 'in', it.kind, it.text, { ...(it.meta ?? {}), via: it.fromMe ? 'celular' : 'whatsapp' }, { externalId: it.externalId, at: it.at });
        out.added++;
        if (!it.fromMe) {
          inbound++;
          if (!conv.lastInboundAt || it.at >= conv.lastInboundAt) { conv.lastInboundAt = it.at; conv.lastInboundText = it.text.slice(0, 200); }
        }
      }
      const newest = last.at >= conv.lastMessageAt;
      conv.lastMessageAt = Math.max(conv.lastMessageAt, last.at);
      if (created) conv.unread = opts.unread?.get(phone) ?? 0;
      if (opts.countUnread) conv.unread += inbound;
      // o chip por onde a conversa passou por último (a resposta sai por ele)
      if (opts.instanceId && (newest || !conv.instanceId)) conv.instanceId = opts.instanceId;
      d.repos.conversations.update(conv);
      if (created || newest) d.repos.conversations.bump(tenantId, conv.id);
      out.touched.push({ conversationId: conv.id, customerId: customer.id, lastMessageId: lastMsg!.id });
    });
  }
  return out;
}
