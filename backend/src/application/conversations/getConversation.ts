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
import { requireConversation, activeMembers, chipsOf } from '../team/access';
import { transferQueues, flowState } from './transferConversation';
import { conversationAppointments, loadAgenda } from '../agenda/agenda';
import { missingMediaKind, canDeleteForEveryone } from './messageMedia';
import { notesDto } from './notes';

/** GET /conversations/:id — mensagens + painel de detalhes do cliente (status de recuperação, venda, produto). */
export function getConversation(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireConversation(d, actor, id);
  // abriu a conversa: os avisos dela no sininho ficam lidos
  if (actor.userId) d.repos.workspace.markRead(actor.userId, d.clock.now(), { conversationId: c.id });
  const cu = requireFound(d.repos.customers.get(tenantId, c.customerId), 'Cliente');
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const users = new Map(d.repos.users.listByTenant(tenantId).map((u) => [u.id, u]));
  // reações do WhatsApp contam como mensagens, mas não viram balões
  const audios = new Map(d.repos.media.listAudios(tenantId).map((a) => [a.id, a]));
  const photos = d.repos.media.productImageVersions(tenantId);
  const all = d.repos.conversations.messages(tenantId, id).filter((m) => m.kind !== 'reaction');
  // áudio, foto e vídeo do WhatsApp (do cliente ou do celular da loja), guardados por um tempo
  const stored = d.repos.media.messagesWithMedia(tenantId, all.filter((m) => m.kind === 'audio' || m.kind === 'image' || m.kind === 'video' || m.kind === 'sticker' || missingMediaKind(m)).map((m) => m.id));
  const canAct = actor.role !== 'agent' || c.assignedTo === actor.userId;
  const canDownload = !!d.whatsapp.downloadMedia;
  const library = new Map(d.repos.media.listLibrary(tenantId).map((i) => [i.id, i]));
  // quando a loja tem mais de um chip ativo, cada bolha ganha "via Chip Fulano" para deixar claro por onde passou
  const chipsAll = d.repos.instances.listByTenant(tenantId);
  const chipLabelById = new Map<string, string>();
  if (chipsAll.length > 1) chipsAll.forEach((i, n) => chipLabelById.set(i.id, i.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`)));
  const msgs = all.map((m) => {
    const chipLabel = m.instanceId ? chipLabelById.get(m.instanceId) ?? null : null;
    const dto: any = messageDto(m, now, tz, m.authorId ? users.get(m.authorId)?.name.split(' ')[0] : null, chipLabel);
    if (m.meta.deleted) {
      // apagada para todos: como no WhatsApp, o conteúdo some do balão
      const del = m.meta.deleted as { byStore?: boolean; by?: string | null };
      dto.deleted = true; dto.text = del.byStore ? `Mensagem apagada${del.by ? ` por ${del.by.split(' ')[0]}` : ''}` : 'O cliente apagou esta mensagem';
      dto.meta = { deleted: true };
      return dto;
    }
    if (canAct && canDeleteForEveryone(m, now)) dto.canDelete = true;
    if (Array.isArray(m.meta.contacts)) {
      dto.contacts = (m.meta.contacts as { name: string; phone: string | null; customerId: string | null }[]).map((x, i) => ({ i, name: x.name, phone: x.phone ? formatIntl(x.phone) : null, customerId: x.customerId }));
    }
    // áudio e foto enviados pela IA: link assinado para ouvir/ver no painel
    const a = m.kind === 'audio' ? audios.get(String(m.meta.audioId)) : null;
    if (a) dto.audioUrl = mediaUrl(d, 'audio', tenantId, a.id, a.createdAt);
    const pid = m.kind === 'image' ? String(m.meta.productId ?? '') : '';
    if (pid && photos.has(pid)) dto.imageUrl = mediaUrl(d, 'product', tenantId, pid, photos.get(pid)!);
    // mídia da galeria enviada (IA, etapa da fila ou equipe)
    const lib = m.meta.libraryId ? library.get(String(m.meta.libraryId)) : null;
    if (lib) {
      const url = mediaUrl(d, 'library', tenantId, lib.id, lib.updatedAt);
      if (lib.kind === 'video') dto.videoUrl = url; else if (lib.kind === 'image') dto.imageUrl = url; else dto.docUrl = url;
    }
    if (stored.has(m.id)) {
      const url = mediaUrl(d, 'message', tenantId, m.id, m.createdAt);
      if (m.kind === 'audio') dto.audioUrl = url; else if (m.kind === 'video') dto.videoUrl = url; else dto.imageUrl = url;
    } else if (canDownload && !dto.audioUrl && !dto.imageUrl) {
      // sem o arquivo guardado (mensagem antiga, enviada pelo celular, vídeo): dá para buscar no WhatsApp
      const miss = missingMediaKind(m);
      if (miss) dto.mediaMissing = miss;
    }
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
  const assignedUser = c.assignedTo !== 'ai' && c.assignedTo !== 'waiting' ? users.get(c.assignedTo) : null;
  const chips = d.repos.instances.listByTenant(tenantId);
  const chipN = chips.findIndex((i) => i.id === c.instanceId);
  const mine = c.assignedTo === actor.userId || c.assignedTo === 'ai' || c.assignedTo === 'waiting';
  // chips que a pessoa logada pode usar pra enviar (os dela + os "sem dono" pra dona). Transferência ainda deixa
  // responder pelo chip original, então inclui também o chip da conversa.
  const myChipIds = new Set(chipsOf(d, actor));
  if (c.instanceId && mine) myChipIds.add(c.instanceId); // quem assumiu pode seguir no chip original
  const visibleChips = chips.filter((i) => myChipIds.has(i.id));
  // chip padrão de envio: o chip do dono logado > o chip do último contato > primeiro da lista
  const myChip = visibleChips.find((i) => i.ownerUserId === actor.userId) ?? null;
  const defaultInstanceId = myChip?.id ?? visibleChips.find((i) => i.id === c.instanceId)?.id ?? visibleChips[0]?.id ?? null;
  return {
    tags: (d.repos.tags.forConversations(tenantId, [id]).get(id) ?? []).map(tagDto),
    id: c.id, queue: c.queueKey, assignedTo: c.assignedTo, assignedName: assignedUser?.name ?? null, aiActive: c.assignedTo === 'ai',
    // atendimento em equipe: aguardando alguém puxar, é minha, posso transferir (e para quem)
    waiting: c.assignedTo === 'waiting', mine: c.assignedTo === actor.userId,
    canTransfer: actor.role !== 'agent' || mine,
    team: activeMembers(d, tenantId).filter((u) => u.id !== c.assignedTo).map((u) => ({ id: u.id, name: u.name, role: u.role, me: u.id === actor.userId })),
    // filas para onde dá para transferir (a atual vem marcada) e o que acontece ao chegar
    queues: actor.role !== 'agent' || mine ? transferQueues(d, c) : [],
    // ficha: fluxo atual, para qual fluxo enviar e a linha do tempo dos fluxos por onde o cliente passou
    flow: flowState(d, c, actor.role !== 'agent' || mine),
    // anotações internas da equipe (o cliente não vê)
    notes: notesDto(d, actor, tenantId, c.id),
    // reuniões marcadas nesta conversa (pela IA ou pela equipe)
    appointments: conversationAppointments(d, tenantId, c.id), agendaOn: loadAgenda(d, tenantId).rules.enabled,
    chip: chips.length > 1 && chipN >= 0 ? { id: chips[chipN].id, label: chips[chipN].label || (chipN === 0 ? 'Chip principal' : `Chip ${chipN + 1}`), number: chips[chipN].number ? formatIntl(chips[chipN].number!) : null } : null,
    chips: visibleChips.length > 1 ? visibleChips.map((i, n) => ({
      id: i.id,
      label: i.label || (chips.findIndex((x) => x.id === i.id) === 0 ? 'Chip principal' : `Chip ${n + 1}`),
      number: i.number ? formatIntl(i.number) : null,
      connected: i.status === 'connected',
      ownerUserId: i.ownerUserId ?? null,
      ownerName: i.ownerUserId ? users.get(i.ownerUserId)?.name ?? null : null,
    })) : [],
    defaultInstanceId,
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
