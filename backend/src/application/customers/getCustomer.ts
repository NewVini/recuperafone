import type { Deps, Actor } from '../shared';
import { tenantOf, requireFound } from '../shared';
import { customerListItem, saleDto, SEGMENT_LABEL } from '../presenters';
import { avatarUrl } from '../whatsapp/avatars';
import { formatBRL } from '../../domain/money';
import { ddmm, ddmmyyyy, MONTHS, toLocal } from '../../domain/time';
import { requireCustomerAccess } from '../team/access';

const QUEUE_NOW: Record<string, string> = { rec: 'Recuperadas', emrec: 'Em recuperação', comp: 'Compraram', sem: 'Clientes novos' };

/** GET /customers/:id — pedidos, conversas e jornada nas filas. */
export function getCustomer(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = requireFound(d.repos.customers.get(tenantId, id), 'Cliente');
  requireCustomerAccess(d, actor, c.id);
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  // pedidos: nome do produto como está no catálogo hoje (a venda guarda o rótulo usado na conversa)
  const catalogName = (pid: string) => d.repos.products.get(tenantId, pid)?.name ?? null;
  const sales = d.repos.sales.byCustomer(tenantId, id).map((s) => { const dto = saleDto(s, tz); return { ...dto, product: s.items.map((i) => { const n = catalogName(i.productId) ?? i.name; return i.qty > 1 ? `${i.qty}× ${n}` : n; }).join(', ') || dto.product }; });
  const recoveredByAi = d.repos.sales.byCustomer(tenantId, id).filter((s) => s.recovered).reduce((a, s) => a + s.amountCents, 0);
  const convs = d.repos.conversations.byCustomer(tenantId, id);
  const rawSales = d.repos.sales.byCustomer(tenantId, id);
  const conversations = convs.map((x) => {
    // todas as mensagens trocadas (inclui avisos do sistema e reações do WhatsApp)
    const msgs = d.repos.conversations.messages(tenantId, x.id);
    const followups = msgs.filter((m) => m.meta.followup).length;
    const first = msgs[0]?.createdAt ?? x.createdAt; const last = msgs[msgs.length - 1]?.createdAt ?? x.lastMessageAt;
    const range = ddmm(first, tz) === ddmm(last, tz) ? ddmm(last, tz) : `${ddmm(first, tz).slice(0, 2)}–${ddmm(last, tz)}`;
    const outcome = x.recoveryStatus === 'recovered' ? 'venda recuperada' : (x.outcome ?? (x.closedAt ? 'encerrada' : 'em andamento')).toLowerCase();
    const sale = rawSales.find((s) => s.conversationId === x.id);
    const subtitle = x.recoveryStatus === 'recovered' ? `Venda recuperada${sale ? ' · ' + formatBRL(sale.amountCents) : ''}` : x.outcome === 'Resolvido' ? 'Resolvido pela IA' : `${x.outcome ?? (x.closedAt ? 'Encerrada' : 'Em andamento')}${sale ? ' · ' + formatBRL(sale.amountCents) : ''}`;
    return { id: x.id, open: !x.closedAt, date: ddmm(x.lastMessageAt, tz), subtitle, title: `${x.topic ?? 'Conversa'} · ${outcome}`, topic: x.topic, topicLong: x.topicLong ?? x.topic, outcome, highlight: x.recoveryStatus === 'recovered',
      meta: `${range} · ${msgs.length} mensagens${followups ? ` · ${followups} follow-up${followups > 1 ? 's' : ''}` : ''}`, recoveryStatus: x.recoveryStatus };
  });
  const journey = d.repos.customers.journey(tenantId, id).map((j) => ({ key: j.queueKey, label: j.label, detail: j.detail || ddmm(j.at, tz), date: ddmm(j.at, tz) }));
  const notes = d.repos.customers.notes(tenantId, id).map((n) => ({ id: n.id, text: n.text, author: n.authorName, date: ddmmyyyy(n.createdAt, tz) }));
  const openConv = convs.find((x) => !x.closedAt) ?? null;
  const assigned = openConv && openConv.assignedTo !== 'ai' && openConv.assignedTo !== 'waiting' ? d.repos.users.get(openConv.assignedTo) : null;
  const profile = d.repos.ai.getProfile(tenantId);
  return {
    ...customerListItem(c, now, tz, avatarUrl(d, c)),
    email: c.email, city: c.city, tags: c.tags, aiSummary: c.aiSummary, aiSummaryShort: c.aiSummaryShort ?? null, since: ddmmyyyy(c.firstSeenAt, tz), recoveries: rawSales.filter((s) => s.recovered).length, aiSuggestion: c.aiSuggestion, source: c.source, preferences: c.preferences,
    recoveredByAi: formatBRL(recoveredByAi), recoveredByAiCents: recoveredByAi,
    currentQueue: QUEUE_NOW[c.segment] ?? SEGMENT_LABEL[c.segment], attendant: assigned ? assigned.name : `IA (${profile?.assistantName ?? 'Rê'})`,
    sales, conversations, journey, notes,
    openConversationId: openConv?.id ?? null, openConversationStatus: openConv?.recoveryStatus ?? null,
    // disparos: null = recebe; data = pediu para sair (ou a loja tirou)
    optOutAt: c.optOutAt ?? null,
    monthsBought: sales.filter((s) => !s.recovered).map((s) => MONTHS[toLocal(s.at, tz).getUTCMonth()].slice(0, 3).toLowerCase()),
  };
}
