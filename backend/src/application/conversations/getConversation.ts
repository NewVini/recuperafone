import type { Deps, Actor } from '../shared';
import { mediaUrl } from '../media/media';
import { tagDto } from './tags';
import { tenantOf, requireFound } from '../shared';
import { messageDto, saleDto, productDto } from '../presenters';
import { formatIntl, initials } from '../../domain/phone';
import { avatarUrl } from '../whatsapp/avatars';
import { formatBRL } from '../../domain/money';
import { ddmmyyyy, ddmm } from '../../domain/time';
import { RECOVERY_LABELS, canTransition } from '../../domain/recovery';
import { statusLine } from './statusLine';
import { recoveryFlowState } from './sendToRecoveryFlow';

/** GET /conversations/:id — mensagens + painel de detalhes do cliente (status de recuperação, venda, produto). */
export function getConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.conversations.get(tenantId, id), 'Conversa');
  const cu = requireFound(d.repos.customers.get(tenantId, c.customerId), 'Cliente');
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const users = new Map(d.repos.users.listByTenant(tenantId).map((u) => [u.id, u]));
  // reações do WhatsApp contam como mensagens, mas não viram balões
  const audios = new Map(d.repos.media.listAudios(tenantId).map((a) => [a.id, a]));
  const photos = d.repos.media.productImageVersions(tenantId);
  const msgs = d.repos.conversations.messages(tenantId, id).filter((m) => m.kind !== 'reaction').map((m) => {
    const dto: any = messageDto(m, now, tz, m.authorId ? users.get(m.authorId)?.name.split(' ')[0] : null);
    // áudio e foto enviados pela IA: link assinado para ouvir/ver no painel
    const a = m.kind === 'audio' ? audios.get(String(m.meta.audioId)) : null;
    if (a) dto.audioUrl = mediaUrl(d, 'audio', tenantId, a.id, a.createdAt);
    const pid = m.kind === 'image' ? String(m.meta.productId ?? '') : '';
    if (pid && photos.has(pid)) dto.imageUrl = mediaUrl(d, 'product', tenantId, pid, photos.get(pid)!);
    return dto;
  });
  const sales = d.repos.sales.byConversation(tenantId, id).map((s) => saleDto(s, tz));
  const recoveredSale = sales.find((s) => s.recovered) ?? null;
  const product = c.productId ? d.repos.products.get(tenantId, c.productId) : null;
  // histórico: as últimas 3 conversas do cliente (rótulo curto)
  const history = d.repos.conversations.byCustomer(tenantId, cu.id).slice(0, 3).map((x) => ({
    id: x.id, date: ddmm(x.lastMessageAt, tz), topic: x.topicShort ?? x.topic ?? 'Conversa',
    outcome: x.recoveryStatus === 'recovered' ? 'Recuperada' : x.outcome ?? (x.closedAt ? 'Encerrada' : 'Em andamento'),
    highlight: x.recoveryStatus === 'recovered',
  }));
  const assignedUser = c.assignedTo !== 'ai' ? users.get(c.assignedTo) : null;
  return {
    tags: (d.repos.tags.forConversations(tenantId, [id]).get(id) ?? []).map(tagDto),
    id: c.id, queue: c.queueKey, assignedTo: c.assignedTo, assignedName: assignedUser?.name ?? null, aiActive: c.assignedTo === 'ai',
    recoveryStatus: c.recoveryStatus, recoveryLabel: RECOVERY_LABELS[c.recoveryStatus], everInRecovery: c.everInRecovery,
    canMarkRecovered: canTransition(c.recoveryStatus, 'recovered', { everInRecovery: c.everInRecovery }),
    canStartRecovery: canTransition(c.recoveryStatus, 'in_recovery', { everInRecovery: c.everInRecovery }),
    // botão "Enviar para o fluxo de recuperação": fila de recuperação, se a conversa já está nela e a próxima etapa
    recoveryFlow: recoveryFlowState(d, c),
    status: statusLine(d, c, users), unread: c.unread,
    customer: {
      id: cu.id, name: cu.name, initials: initials(cu.name), avatar: avatarUrl(d, cu), phone: formatIntl(cu.phone), since: ddmmyyyy(cu.firstSeenAt, tz),
      orders: cu.ordersCount, total: formatBRL(cu.totalSpentCents), totalCents: cu.totalSpentCents, aiSummary: cu.aiSummary, aiSummaryShort: cu.aiSummaryShort ?? null, conversationSummary: c.aiSummary ?? null, tags: cu.tags, history,
    },
    // rótulo do produto: o item vendido nesta conversa (como foi registrado na venda) ou o assunto
    product: product ? { ...productDto(product), label: recoveredSale?.items?.find((i: any) => i.productId === product.id)?.name ?? c.topic ?? product.name } : null,
    topic: c.topic,
    messages: msgs,
    sales, recoveredSale,
  };
}
