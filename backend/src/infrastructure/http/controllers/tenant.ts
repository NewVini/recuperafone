import type { Router } from '../router';
import { billingOptions, publicPlans, quoteCheckout, startCheckout, refreshPix, cancelSubscription, resumeSubscription, billingStatus } from '../../../application/billing/checkout';
import type { Deps } from '../../../application/shared';
import { s, parse } from '../validation';
import { actorOf, q, OWNER_AGENT, OWNER } from './common';
import { getOnboarding, updateOnboarding } from '../../../application/onboarding/onboarding';
import { createInstance, getQr, getStatus, disconnect, simulateScan } from '../../../application/whatsapp/instance';
import { syncWhatsAppHistory } from '../../../application/whatsapp/syncHistory';
import { setWhatsAppMode, pairConnector, unpairConnector } from '../../../application/whatsapp/bridge';
import { claimLocalSession } from '../../../application/whatsapp/localSession';
import { getHud } from '../../../application/reports/getHud';
import { avatarImage } from '../../../application/whatsapp/avatars';
import { listAudioLibrary, uploadAudio, deleteAudio, restoreDefaultAudios, uploadProductImage, removeProductImage, mediaFile, MEDIA_PATH } from '../../../application/media/media';
import { listLibrary, uploadLibraryItem, updateLibraryItem, deleteLibraryItem, sendLibraryFromPanel } from '../../../application/media/library';
import { listTags, createTag, deleteTag, setConversationTags } from '../../../application/conversations/tags';
import { DomainError } from '../../../domain/errors';
import { getAgenda, updateAgendaRules, setGoogleCalendar, setCalendly, cancelAppointment, bookFromPanel, previewSlots } from '../../../application/agenda/agenda';
import { listCampaigns, getCampaign, createCampaign, updateCampaign, deleteCampaign, startCampaign, pauseCampaign, resumeCampaign, cancelCampaign, duplicateCampaign, previewAudience, renderSamples, setCustomerOptOut, uploadCampaignList, removeCampaignList, getTimeline, getLeads } from '../../../application/campaigns/campaigns';
import { listConversations } from '../../../application/conversations/listConversations';
import { getConversation } from '../../../application/conversations/getConversation';
import { markRead } from '../../../application/conversations/markRead';
import { sendAgentMessage } from '../../../application/conversations/sendAgentMessage';
import { assumeConversation } from '../../../application/conversations/assumeConversation';
import { releaseConversation } from '../../../application/conversations/releaseConversation';
import { markRecovered } from '../../../application/conversations/markRecovered';
import { setRecoveryStatus } from '../../../application/conversations/setRecoveryStatus';
import { sendToRecoveryFlow } from '../../../application/conversations/sendToRecoveryFlow';
import { listCustomers } from '../../../application/customers/listCustomers';
import { getCustomer } from '../../../application/customers/getCustomer';
import { updateCustomer } from '../../../application/customers/updateCustomer';
import { addCustomerNote } from '../../../application/customers/addCustomerNote';
import { exportCustomer } from '../../../application/customers/exportCustomer';
import { deleteCustomer } from '../../../application/customers/deleteCustomer';
import { listProducts } from '../../../application/inventory/listProducts';
import { createProduct } from '../../../application/inventory/createProduct';
import { updateProduct } from '../../../application/inventory/updateProduct';
import { adjustStock } from '../../../application/inventory/adjustStock';
import { importInventoryCsv, saveInventoryDraft, getInventoryDraft, importInventoryDraft } from '../../../application/inventory/importInventoryCsv';
import { listMovements } from '../../../application/inventory/listMovements';
import { listQueues } from '../../../application/queues/listQueues';
import { getFlow, saveFlow, getFlowTemplate } from '../../../application/queues/flow';
import { createQueue } from '../../../application/queues/createQueue';
import { updateQueue } from '../../../application/queues/updateQueue';
import { reorderQueues } from '../../../application/queues/reorderQueues';
import { previewQueue } from '../../../application/queues/previewQueue';
import { getAIProfile } from '../../../application/ai/getAIProfile';
import { updateAIProfile, resetAIProfile } from '../../../application/ai/updateAIProfile';
import { testAI, previewAI } from '../../../application/ai/testAI';
import { getAIProviders, updateAIProviders } from '../../../application/ai/providers';
import { addReferenceFile, removeReferenceFile } from '../../../application/ai/referenceFiles';
import { getSummary, getDaily } from '../../../application/reports/getSummary';
import { getRecoveredSales } from '../../../application/reports/getRecoveredSales';
import { getSubscription, changePlan, setOveragePolicy, listInvoices } from '../../../application/billing/billing';
import { getSettings, updateSettings, listQuickReplies, addQuickReply, inviteMember } from '../../../application/settings/settings';
import { getTeam, createMember, updateMember, setMemberPassword } from '../../../application/team/team';
import { requireConversation, requireCustomerAccess } from '../../../application/team/access';
import { transferConversation, sendToFlow } from '../../../application/conversations/transferConversation';
import { listChips, createChip, updateChip, placeChip, cancelMove, deleteChip, registerDevice, renameDevice, revokeDevice } from '../../../application/whatsapp/chips';
import { askFlowAssistant, FLOW_AI_EXAMPLES } from '../../../application/queues/flowAssistant';
import { loadMessageMedia, deleteForEveryone, openSharedContact } from '../../../application/conversations/messageMedia';
import { setStoreLogo, removeStoreLogo } from '../../../application/settings/logo';
import { listNotifications, readNotifications } from '../../../application/notifications/notifications';
import { refreshConversationSummary } from '../../../application/ai/summaries';
import { addConversationNote, updateConversationNote, deleteConversationNote } from '../../../application/conversations/notes';
import { flowBoard } from '../../../application/queues/board';
import { sendAgentAudio } from '../../../application/conversations/sendAgentAudio';

const A = { roles: [...OWNER_AGENT] };
const O = { roles: [...OWNER] };
const str = (max = 200) => s.string({ max });

const condition = s.object({ join: s.enum(['SE', 'E', 'OU'] as const), field: s.enum(['total_spent', 'first_seen', 'orders', 'last_customer_reply', 'product_mentioned', 'tag', 'recovery_status'] as const), op: s.enum(['gt', 'lt', 'eq', 'within_last', 'more_than_ago', 'exists', 'contains'] as const), value: str(60) });
const step = s.object({ when: str(20), action: s.enum(['ai_reply', 'ai_followup', 'offer_coupon', 'assign_agent', 'reactivation'] as const), what: str(80), detail: s.string({ max: 200, min: 0 }) });
const queueBody = { name: s.string({ min: 1, max: 60 }), color: s.optional(str(20)), summary: s.optional(str(120)), active: s.optional(s.boolean()), marksRecovery: s.optional(s.boolean()), conditions: s.array(condition, { max: 10 }), steps: s.array(step, { max: 10 }) };
const list = (max = 30) => s.array(s.string({ max: 200 }), { max });
const aiProfileSchema = s.object({
  assistantName: s.optional(s.string({ min: 1, max: 40 })), persona: s.optional(str(600)), storeDescription: s.optional(str(1000)), businessContext: s.optional(str(8000)),
  tone: s.optional(s.enum(['amigavel', 'formal', 'direto'] as const)), useEmojis: s.optional(s.boolean()), length: s.optional(s.enum(['curtas', 'medias', 'detalhadas'] as const)), address: s.optional(s.enum(['voce', 'senhor'] as const)),
  business: s.optional(s.object({ sells: s.optional(str(600)), deadlines: s.optional(str(300)), shipping: s.optional(str(300)), payment: s.optional(str(300)), exchanges: s.optional(str(300)), hours: s.optional(str(120)), address: s.optional(str(200)) })),
  alwaysDo: s.optional(list()), neverDo: s.optional(list()), forbiddenTopics: s.optional(list()),
  limits: s.optional(s.object({ maxDiscountPct: s.optional(s.number({ min: 0, max: 50 })), canNegotiateShipping: s.optional(s.boolean()), canReserve: s.optional(s.boolean()), reserveHours: s.optional(s.number({ int: true, min: 0, max: 168 })), canSendPix: s.optional(s.boolean()), canOfferCoupon: s.optional(s.boolean()), autoReply: s.optional(s.boolean()) })),
  handoff: s.optional(s.object({ onExplicitRequest: s.optional(s.boolean()), onComplaint: s.optional(s.boolean()), aboveValueCents: s.optional(s.nullable(s.number({ int: true, min: 0, max: 100_000_000 }))), onAngry: s.optional(s.boolean()), keywords: s.optional(list(20)) })),
  examples: s.optional(s.array(s.object({ q: s.string({ min: 1, max: 500 }), a: s.string({ min: 1, max: 1000 }) }), { max: 20 })),
  messages: s.optional(s.object({ greeting: s.optional(str(500)), outOfHours: s.optional(str(500)), followup1: s.optional(str(500)), followup2: s.optional(str(500)), followup3: s.optional(str(500)) })),
  imageToText: s.optional(s.object({ enabled: s.boolean(), provider: s.enum(['google_vision', 'gemini_vision', 'mock'] as const) })),
  audioToText: s.optional(s.object({ enabled: s.boolean() })),
});

export function tenantRoutes(r: Router, d: Deps) {
  /** a conversa (ou o cliente) da rota está ao alcance de quem pede? (atendente só mexe no que enxerga) */
  const guardConv = (ctx: any) => { const a = actorOf(ctx); requireConversation(d, a, String(ctx.params.id)); return a; };
  const guardCust = (ctx: any) => { const a = actorOf(ctx); requireCustomerAccess(d, a, String(ctx.params.id)); return a; };
  // onboarding
  r.get('/onboarding', (ctx) => getOnboarding(d, actorOf(ctx)), O);
  r.put('/onboarding', (ctx) => updateOnboarding(d, actorOf(ctx), parse(s.object({ step: s.optional(s.enum(['plano', 'chip', 'ia', 'estoque', 'pronto', 'done'] as const)), estimatedLeads: s.optional(s.number({ int: true, min: 0, max: 100000 })), planId: s.optional(s.enum(['start', 'cresc', 'escala'] as const)), completed: s.optional(s.boolean()) }), ctx.body)), O);
  // whatsapp
  r.post('/whatsapp/instance', (ctx) => createInstance(d, actorOf(ctx)), O);
  r.get('/whatsapp/qr', (ctx) => getQr(d, actorOf(ctx)), O);
  r.post('/whatsapp/simulate-scan', (ctx) => simulateScan(d, actorOf(ctx)), O);
  r.get('/whatsapp/status', (ctx) => getStatus(d, actorOf(ctx)), A);
  r.post('/whatsapp/disconnect', (ctx) => disconnect(d, actorOf(ctx)), O);
  // onde o WhatsApp roda: servidor (Evolution) ou navegador da loja (extensão Recuperafone Conector)
  r.put('/whatsapp/mode', (ctx) => setWhatsAppMode(d, actorOf(ctx), parse(s.object({ mode: s.enum(['server', 'browser'] as const) }), ctx.body).mode), O);
  r.post('/whatsapp/bridge/pair', (ctx) => pairConnector(d, actorOf(ctx)), O);
  // programa do Windows: traz a sessão do servidor para o computador da loja (pede a senha de novo)
  r.post('/whatsapp/local/claim', (ctx) => claimLocalSession(d, actorOf(ctx), parse(s.object({ password: s.string({ min: 1, max: 200, trim: false }), version: s.optional(s.string({ max: 20 })) }), ctx.body)), { ...O, rateLimit: 'login' });
  r.post('/whatsapp/bridge/unpair', (ctx) => unpairConnector(d, actorOf(ctx)), O);
  r.post('/whatsapp/sync', (ctx) => { const a = actorOf(ctx); return syncWhatsAppHistory(d, a.tenantId!, a); }, O);
  // vários chips: cada um roda no servidor ou num computador da loja (que pode rodar vários)
  const chipId = (ctx: any) => String(ctx.params.id).slice(0, 60);
  r.get('/whatsapp/chips', (ctx) => listChips(d, actorOf(ctx)), O);
  r.post('/whatsapp/chips', (ctx) => { ctx.res.statusCode = 201; return createChip(d, actorOf(ctx), parse(s.object({ label: s.optional(s.string({ max: 40 })), runner: s.optional(s.string({ max: 60 })) }), ctx.body)); }, O);
  r.patch('/whatsapp/chips/:id', (ctx) => updateChip(d, actorOf(ctx), chipId(ctx), parse(s.object({ label: s.optional(s.string({ min: 1, max: 40 })), position: s.optional(s.number({ int: true, min: 0, max: 50 })), ownerUserId: s.optional(s.nullable(s.string({ max: 60 }))), aiInbound: s.optional(s.boolean()), aiOngoing: s.optional(s.boolean()) }), ctx.body)), O);
  r.post('/whatsapp/chips/:id/place', (ctx) => placeChip(d, actorOf(ctx), chipId(ctx), parse(s.object({ runner: s.string({ min: 1, max: 60 }) }), ctx.body).runner), O);
  r.post('/whatsapp/chips/:id/cancel-move', (ctx) => cancelMove(d, actorOf(ctx), chipId(ctx)), O);
  r.delete('/whatsapp/chips/:id', (ctx) => deleteChip(d, actorOf(ctx), chipId(ctx)), O);
  r.post('/whatsapp/chips/:id/connect', (ctx) => createInstance(d, actorOf(ctx), chipId(ctx)), O);
  r.get('/whatsapp/chips/:id/qr', (ctx) => getQr(d, actorOf(ctx), chipId(ctx)), O);
  r.get('/whatsapp/chips/:id/status', (ctx) => getStatus(d, actorOf(ctx), chipId(ctx)), O);
  r.post('/whatsapp/chips/:id/disconnect', (ctx) => disconnect(d, actorOf(ctx), chipId(ctx)), O);
  r.post('/whatsapp/chips/:id/simulate-scan', (ctx) => simulateScan(d, actorOf(ctx), chipId(ctx)), O);
  r.post('/whatsapp/chips/:id/sync', (ctx) => { const a = actorOf(ctx); return syncWhatsAppHistory(d, a.tenantId!, a, chipId(ctx)); }, O);
  // computadores da loja com o programa do Windows (ligar pede a senha da dona de novo)
  r.post('/devices', (ctx) => { ctx.res.statusCode = 201; return registerDevice(d, actorOf(ctx), parse(s.object({ password: s.string({ min: 1, max: 200, trim: false }), name: s.optional(s.string({ max: 60 })), version: s.optional(s.string({ max: 20 })), platform: s.optional(s.string({ max: 20 })), chips: s.optional(s.array(s.string({ max: 60 }), { max: 10 })) }), ctx.body)); }, { ...O, rateLimit: 'login' });
  r.patch('/devices/:id', (ctx) => renameDevice(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), parse(s.object({ name: s.string({ min: 1, max: 60 }) }), ctx.body).name), O);
  r.delete('/devices/:id', (ctx) => revokeDevice(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), q(ctx, 'force') === '1'), O);
  // biblioteca de áudios por categoria (a IA e o fluxo sorteiam um) e fotos de produto (a IA envia quando pedem)
  r.get('/audios', (ctx) => listAudioLibrary(d, actorOf(ctx)), A);
  r.post('/audios', (ctx) => { ctx.res.statusCode = 201; return uploadAudio(d, actorOf(ctx), parse(s.object({ category: s.string({ min: 1, max: 40 }), name: s.optional(s.string({ max: 80 })), mime: s.string({ min: 1, max: 60 }), dataBase64: s.string({ min: 1, max: 3_000_000, trim: false }), durationMs: s.optional(s.number({ int: true, min: 0, max: 600_000 })), transcript: s.optional(s.string({ max: 300 })) }), ctx.body) as any); }, { ...O, bodyLimit: 3 * 1024 * 1024 });
  r.delete('/audios/:id', (ctx) => deleteAudio(d, actorOf(ctx), ctx.params.id), O);
  r.post('/audios/defaults', (ctx) => restoreDefaultAudios(d, actorOf(ctx)), O);
  r.post('/products/:id/image', (ctx) => uploadProductImage(d, actorOf(ctx), ctx.params.id, parse(s.object({ mime: s.string({ min: 1, max: 40 }), dataBase64: s.string({ min: 1, max: 1_500_000, trim: false }), applyToSizes: s.optional(s.boolean()) }), ctx.body) as any), { ...O, bodyLimit: 2 * 1024 * 1024 });
  r.delete('/products/:id/image', (ctx) => removeProductImage(d, actorOf(ctx), ctx.params.id), O);
  for (const kind of ['audio', 'product', 'message', 'library', 'logo'] as const) {
    r.get(`/media/${MEDIA_PATH[kind]}/:id`, (ctx) => {
      const f = mediaFile(d, kind, q(ctx, 't') ?? '', ctx.params.id, q(ctx, 'v') ?? '', q(ctx, 's') ?? '');
      if (!f) throw new DomainError('NOT_FOUND', 'Arquivo não encontrado');
      const buf = Buffer.from(f.data);
      const head = { 'content-type': f.mime, 'cache-control': 'private, max-age=604800, immutable', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', ...(f.mime === 'application/pdf' ? { 'content-disposition': 'inline' } : {}) };
      // vídeo e áudio pedem pedaços (Range) para avançar e voltar no player
      const range = /^bytes=(\d*)-(\d*)$/.exec(ctx.headers.range ?? '');
      if (range && buf.length) {
        let start = range[1] ? Number(range[1]) : Math.max(0, buf.length - Number(range[2] || 0));
        let end = range[1] && range[2] ? Number(range[2]) : buf.length - 1;
        end = Math.min(end, buf.length - 1); start = Math.min(start, end);
        ctx.res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${buf.length}`, 'content-length': String(end - start + 1) });
        ctx.res.end(buf.subarray(start, end + 1));
        return undefined;
      }
      ctx.res.writeHead(200, { ...head, 'content-length': String(buf.length) });
      ctx.res.end(buf);
      return undefined;
    }, { auth: 'none' });
  }
  // galeria de mídia (vídeo, foto, PDF + descrição): a IA e as etapas das filas enviam
  r.get('/media-library', (ctx) => listLibrary(d, actorOf(ctx)), A);
  r.post('/media-library', (ctx) => { ctx.res.statusCode = 201; return uploadLibraryItem(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 80 }), description: s.optional(s.string({ max: 600 })), mime: s.string({ min: 1, max: 60 }), dataBase64: s.string({ min: 1, max: 110_000_000, trim: false }), aiEnabled: s.optional(s.boolean()) }), ctx.body) as any); }, { ...O, bodyLimit: 112 * 1024 * 1024 });
  r.patch('/media-library/:id', (ctx) => updateLibraryItem(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), parse(s.object({ name: s.optional(s.string({ max: 80 })), description: s.optional(s.string({ max: 600 })), aiEnabled: s.optional(s.boolean()) }), ctx.body) as any), O);
  r.delete('/media-library/:id', (ctx) => deleteLibraryItem(d, actorOf(ctx), String(ctx.params.id).slice(0, 60)), O);
  r.post('/conversations/:id/library', (ctx) => { const b = parse(s.object({ mediaId: s.string({ min: 1, max: 60 }), caption: s.optional(s.string({ max: 1000 })) }), ctx.body); return sendLibraryFromPanel(d, guardConv(ctx), ctx.params.id, b.mediaId, b.caption ?? ''); }, A);
  // etiquetas de conversa (nome e cor)
  r.get('/tags', (ctx) => listTags(d, actorOf(ctx)), A);
  r.post('/tags', (ctx) => { ctx.res.statusCode = 201; return createTag(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 40 }), color: s.optional(s.string({ max: 40 })) }), ctx.body) as any); }, A);
  r.delete('/tags/:id', (ctx) => deleteTag(d, actorOf(ctx), ctx.params.id), A);
  r.put('/conversations/:id/tags', (ctx) => setConversationTags(d, guardConv(ctx), ctx.params.id, parse(s.object({ tagIds: s.array(s.string({ max: 40 }), { max: 10 }) }), ctx.body).tagIds as string[]), A);
  // foto de perfil: <img> não manda token, então vale a assinatura do link (gerado só para quem está logado na loja)
  r.get('/media/avatars/:id', (ctx) => {
    const img = avatarImage(d, q(ctx, 't') ?? '', ctx.params.id, q(ctx, 'v') ?? '', q(ctx, 's') ?? '');
    if (!img) throw new DomainError('NOT_FOUND', 'Foto não encontrada');
    ctx.res.writeHead(200, { 'content-type': img.mime, 'content-length': String(img.data.byteLength), 'cache-control': 'private, max-age=604800, immutable' });
    ctx.res.end(Buffer.from(img.data));
    return undefined;
  }, { auth: 'none' });
  // conversas
  r.get('/conversations', (ctx) => listConversations(d, actorOf(ctx), { queue: q(ctx, 'queue'), status: q(ctx, 'status'), q: q(ctx, 'q'), cursor: q(ctx, 'cursor'), limit: Number(q(ctx, 'limit') ?? 50), assigned: q(ctx, 'assigned') }), A);
  r.get('/conversations/:id', (ctx) => getConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/read', (ctx) => markRead(d, guardConv(ctx), ctx.params.id), A);
  r.post('/conversations/:id/transfer', (ctx) => { const b = parse(s.object({ to: s.string({ min: 1, max: 120 }), note: s.optional(s.string({ max: 140 })) }), ctx.body); return transferConversation(d, actorOf(ctx), ctx.params.id, b.to, b.note); }, A);
  r.post('/conversations/:id/audio', (ctx) => sendAgentAudio(d, actorOf(ctx), ctx.params.id, parse(s.object({ mime: s.string({ min: 1, max: 60 }), dataBase64: s.string({ min: 1, max: 4_100_000, trim: false }), durationMs: s.optional(s.number({ int: true, min: 0, max: 600_000 })) }), ctx.body) as any), { ...A, bodyLimit: 4 * 1024 * 1024 });
  r.post('/conversations/:id/messages', (ctx) => { const b = parse(s.object({ text: s.string({ min: 1, max: 4000 }), instanceId: s.optional(s.string({ max: 60 })) }), ctx.body); return sendAgentMessage(d, actorOf(ctx), ctx.params.id, b.text, { instanceId: b.instanceId ?? null }); }, A);
  r.post('/conversations/:id/assume', (ctx) => assumeConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/release', (ctx) => releaseConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/mark-recovered', (ctx) => markRecovered(d, guardConv(ctx), ctx.params.id, parse(s.object({ amountCents: s.number({ int: true, min: 1, max: 100_000_000 }), items: s.optional(s.array(s.object({ productId: s.string({ max: 60 }), qty: s.number({ int: true, min: 1, max: 1000 }) }), { max: 20 })), paymentMethod: s.optional(s.string({ max: 30 })) }), ctx.body)), A);
  r.post('/conversations/:id/flow', (ctx) => { const b = parse(s.object({ queue: s.string({ min: 1, max: 100 }), note: s.optional(s.string({ max: 140 })) }), ctx.body); return sendToFlow(d, actorOf(ctx), ctx.params.id, b.queue, b.note); }, A);
  // mídia antiga (baixa pelo chip), apagar para todos e abrir conversa com contato compartilhado
  r.post('/conversations/:id/messages/:mid/media', (ctx) => loadMessageMedia(d, guardConv(ctx), ctx.params.id, String(ctx.params.mid).slice(0, 60)), A);
  r.delete('/conversations/:id/messages/:mid', (ctx) => deleteForEveryone(d, guardConv(ctx), ctx.params.id, String(ctx.params.mid).slice(0, 60)), A);
  r.post('/conversations/:id/messages/:mid/contacts/:n/open', (ctx) => openSharedContact(d, guardConv(ctx), ctx.params.id, String(ctx.params.mid).slice(0, 60), Math.max(0, Math.min(9, Number(ctx.params.n) || 0))), A);
  // anotações internas (Zendesk), resumo da IA sob demanda
  r.post('/conversations/:id/notes', (ctx) => addConversationNote(d, guardConv(ctx), ctx.params.id, parse(s.object({ text: s.string({ min: 1, max: 2000 }) }), ctx.body).text), A);
  r.patch('/conversations/:id/notes/:noteId', (ctx) => updateConversationNote(d, guardConv(ctx), ctx.params.id, String(ctx.params.noteId).slice(0, 60), parse(s.object({ text: s.string({ min: 1, max: 2000 }) }), ctx.body).text), A);
  r.delete('/conversations/:id/notes/:noteId', (ctx) => deleteConversationNote(d, guardConv(ctx), ctx.params.id, String(ctx.params.noteId).slice(0, 60)), A);
  r.post('/conversations/:id/summary', (ctx) => refreshConversationSummary(d, guardConv(ctx), ctx.params.id), A);
  // notificações (sininho) e logo da loja
  r.get('/notifications', (ctx) => listNotifications(d, actorOf(ctx)), A);
  r.post('/notifications/read', (ctx) => readNotifications(d, actorOf(ctx), parse(s.object({ ids: s.optional(s.array(s.string({ max: 60 }), { max: 200 })), conversationId: s.optional(s.string({ max: 60 })) }), ctx.body ?? {}) as any), A);
  r.put('/settings/logo', (ctx) => setStoreLogo(d, actorOf(ctx), parse(s.object({ mime: s.string({ min: 1, max: 40 }), dataBase64: s.string({ min: 1, max: 1_400_000, trim: false }) }), ctx.body) as any), { ...O, bodyLimit: 1536 * 1024 });
  r.delete('/settings/logo', (ctx) => removeStoreLogo(d, actorOf(ctx)), O);
  r.post('/conversations/:id/recovery-flow', (ctx) => sendToRecoveryFlow(d, guardConv(ctx), ctx.params.id), A);
  r.post('/conversations/:id/status', (ctx) => setRecoveryStatus(d, guardConv(ctx), ctx.params.id, parse(s.object({ status: s.enum(['in_recovery'] as const) }), ctx.body).status), A);
  // clientes
  r.get('/customers', (ctx) => listCustomers(d, actorOf(ctx), { segment: q(ctx, 'segment'), q: q(ctx, 'q'), cursor: q(ctx, 'cursor'), limit: Number(q(ctx, 'limit') ?? 50) }), A);
  r.get('/customers/:id', (ctx) => getCustomer(d, actorOf(ctx), ctx.params.id), A);
  r.patch('/customers/:id', (ctx) => updateCustomer(d, guardCust(ctx), ctx.params.id, parse(s.object({ name: s.optional(s.string({ min: 1, max: 80 })), email: s.optional(s.nullable(s.string({ max: 254 }))), city: s.optional(s.nullable(str(80))), tags: s.optional(s.array(s.string({ max: 30 }), { max: 20 })), preferences: s.optional(s.nullable(str(500))) }), ctx.body)), A);
  r.post('/customers/:id/notes', (ctx) => addCustomerNote(d, guardCust(ctx), ctx.params.id, parse(s.object({ text: s.string({ min: 1, max: 2000 }) }), ctx.body).text), A);
  r.get('/customers/:id/export', (ctx) => exportCustomer(d, actorOf(ctx), ctx.params.id), O);
  r.delete('/customers/:id', (ctx) => deleteCustomer(d, actorOf(ctx), ctx.params.id), O);
  // estoque
  r.get('/products', (ctx) => listProducts(d, actorOf(ctx), { state: q(ctx, 'state'), q: q(ctx, 'q'), cursor: q(ctx, 'cursor'), limit: Number(q(ctx, 'limit') ?? 50) }), A);
  r.post('/products', (ctx) => { ctx.res.statusCode = 201; return createProduct(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 120 }), sku: s.string({ min: 1, max: 40 }), priceCents: s.number({ int: true, min: 0, max: 100_000_000 }), stock: s.number({ int: true, min: 0, max: 1_000_000 }), stockMax: s.optional(s.number({ int: true, min: 1, max: 1_000_000 })) }), ctx.body)); }, O);
  r.patch('/products/:id', (ctx) => updateProduct(d, actorOf(ctx), ctx.params.id, parse(s.object({ name: s.optional(s.string({ min: 1, max: 120 })), sku: s.optional(s.string({ min: 1, max: 40 })), priceCents: s.optional(s.number({ int: true, min: 0, max: 100_000_000 })), stockMax: s.optional(s.number({ int: true, min: 1 })), active: s.optional(s.boolean()), stock: s.optional(s.number()) }), ctx.body)), O);
  r.post('/products/:id/adjust', (ctx) => { const b = parse(s.object({ delta: s.number({ int: true, min: -1_000_000, max: 1_000_000 }), reason: s.optional(s.enum(['adjust', 'return'] as const)) }), ctx.body); return adjustStock(d, actorOf(ctx), ctx.params.id, b.delta, b.reason); }, A);
  r.post('/inventory/import', (ctx) => {
    const isCsv = (ctx.headers['content-type'] ?? '').startsWith('text/csv');
    const csv = isCsv ? ctx.rawBody : parse(s.object({ csv: s.string({ max: 10_000_000, trim: false }), dryRun: s.optional(s.boolean()) }), ctx.body).csv;
    return importInventoryCsv(d, actorOf(ctx), csv, { dryRun: q(ctx, 'dryRun') === '1' || (!isCsv && !!ctx.body?.dryRun) });
  }, { ...O, bodyLimit: 10 * 1024 * 1024, contentTypes: ['application/json', 'text/csv'] });
  r.get('/inventory/import/draft', (ctx) => ({ draft: getInventoryDraft(d, actorOf(ctx)) }), O);
  r.put('/inventory/import/draft', (ctx) => {
    const isCsv = (ctx.headers['content-type'] ?? '').startsWith('text/csv');
    const csv = isCsv ? ctx.rawBody : parse(s.object({ csv: s.string({ max: 10_000_000, trim: false }) }), ctx.body).csv;
    return { draft: saveInventoryDraft(d, actorOf(ctx), q(ctx, 'name') ?? 'estoque.csv', csv) };
  }, { ...O, bodyLimit: 10 * 1024 * 1024, contentTypes: ['application/json', 'text/csv'] });
  r.post('/inventory/import/draft/commit', (ctx) => importInventoryDraft(d, actorOf(ctx)) ?? { created: 0, updated: 0, total: 0 }, O);
  r.get('/inventory/movements', (ctx) => listMovements(d, actorOf(ctx), { productId: q(ctx, 'productId'), limit: Number(q(ctx, 'limit') ?? 50) }), A);
  // filas
  r.get('/queues', (ctx) => listQueues(d, actorOf(ctx)), A);
  // flow builder de filas e regras (blocos e setas); o desenho é validado e compilado em filas no domínio
  r.get('/flow', (ctx) => getFlow(d, actorOf(ctx)), A);
  r.get('/flow/template', () => getFlowTemplate(), A);
  r.get('/flow/board', (ctx) => flowBoard(d, actorOf(ctx)), A);
  r.put('/flow', (ctx) => {
    const g = ctx.body?.graph;
    if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) throw new DomainError('VALIDATION', 'Envie o fluxo com blocos e setas');
    const clean = {
      nodes: g.nodes.map((n: any) => ({ id: String(n?.id ?? ''), type: String(n?.type ?? ''), x: Math.round(Number(n?.x) || 0), y: Math.round(Number(n?.y) || 0), data: n?.data && typeof n.data === 'object' && !Array.isArray(n.data) ? Object.fromEntries(Object.entries(n.data).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).map(([k, v]) => [k.slice(0, 30), typeof v === 'string' ? v.slice(0, 300) : v])) : {} })),
      edges: g.edges.map((e: any) => ({ id: String(e?.id ?? '').slice(0, 60), from: String(e?.from ?? ''), to: String(e?.to ?? '') })),
    };
    return saveFlow(d, actorOf(ctx), clean as any);
  }, { ...O, bodyLimit: 512 * 1024 });
  r.get('/flow/ai', () => ({ examples: FLOW_AI_EXAMPLES }), O);
  r.post('/flow/ai', (ctx) => {
    const b = ctx.body ?? {};
    const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-12).map((m: any) => ({ role: m?.role === 'assistant' ? 'assistant' as const : 'user' as const, text: String(m?.text ?? '').slice(0, 2000) })).filter((m: any) => m.text.trim());
    return askFlowAssistant(d, actorOf(ctx), { messages, graph: b.graph && Array.isArray(b.graph.nodes) && Array.isArray(b.graph.edges) ? b.graph : null });
  }, { ...O, bodyLimit: 512 * 1024 });
  r.post('/queues', (ctx) => { ctx.res.statusCode = 201; return createQueue(d, actorOf(ctx), parse(s.object(queueBody), ctx.body)); }, O);
  r.put('/queues/:id', (ctx) => updateQueue(d, actorOf(ctx), ctx.params.id, parse(s.object({ ...queueBody, name: s.optional(queueBody.name), conditions: s.optional(queueBody.conditions), steps: s.optional(queueBody.steps) }), ctx.body)), O);
  r.post('/queues/reorder', (ctx) => reorderQueues(d, actorOf(ctx), parse(s.object({ ids: s.array(s.string({ max: 60 }), { max: 50 }) }), ctx.body).ids), O);
  r.post('/queues/:id/preview', (ctx) => previewQueue(d, actorOf(ctx), ctx.params.id, ctx.body?.conditions ? parse(s.object({ conditions: s.array(condition, { max: 10 }) }), ctx.body).conditions : undefined), A);
  // IA
  r.get('/ai/profile', (ctx) => getAIProfile(d, actorOf(ctx)), A);
  r.put('/ai/profile', (ctx) => updateAIProfile(d, actorOf(ctx), parse(aiProfileSchema, ctx.body) as any), O);
  r.post('/ai/profile/reset', (ctx) => resetAIProfile(d, actorOf(ctx)), O);
  r.post('/ai/preview', (ctx) => { const b = parse(s.object({ assistantName: s.optional(s.string({ min: 1, max: 40 })), tone: s.optional(s.enum(['amigavel', 'formal', 'direto'] as const)) }), ctx.body); return previewAI(d, actorOf(ctx), b); }, A);
  r.post('/ai/test', (ctx) => { const b = parse(s.object({ message: s.string({ min: 1, max: 2000 }), draft: s.optional(aiProfileSchema) }), ctx.body); return testAI(d, actorOf(ctx), b.message, b.draft as any); }, A);
  r.get('/ai/providers', (ctx) => getAIProviders(d, actorOf(ctx)), O);
  r.put('/ai/providers', (ctx) => updateAIProviders(d, actorOf(ctx), parse(s.object({ provider: s.optional(s.enum(['env', 'gemini', 'openai_compatible', 'mock'] as const)), model: s.optional(str(80)), apiKey: s.optional(s.nullable(s.string({ max: 300 }))), temperature: s.optional(s.number({ min: 0, max: 1.5 })), baseUrl: s.optional(s.nullable(str(200))), visionProvider: s.optional(s.enum(['google_vision', 'gemini_vision', 'mock'] as const)), visionApiKey: s.optional(s.nullable(s.string({ max: 300 }))), useOwnKey: s.optional(s.boolean()) }), ctx.body)), O);
  r.post('/ai/references', (ctx) => addReferenceFile(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 120 }), kind: s.optional(s.enum(['catalogo', 'politicas', 'outro'] as const)), mimeType: s.string({ max: 80 }), text: s.optional(s.string({ max: 5_000_000, trim: false })), base64: s.optional(s.string({ max: 14_000_000, trim: false })) }), ctx.body)), { ...O, bodyLimit: 10 * 1024 * 1024 });
  r.delete('/ai/references/:id', (ctx) => removeReferenceFile(d, actorOf(ctx), ctx.params.id), O);
  // relatórios
  r.get('/reports/summary', (ctx) => getSummary(d, actorOf(ctx), q(ctx, 'period') ?? '7d', q(ctx, 'from'), q(ctx, 'to')), A);
  r.get('/reports/hud', (ctx) => getHud(d, actorOf(ctx), q(ctx, 'period') ?? '7d'), A);
  r.get('/reports/daily', (ctx) => getDaily(d, actorOf(ctx), q(ctx, 'period') ?? '30d', q(ctx, 'from'), q(ctx, 'to')), A);
  r.get('/reports/recovered-sales', (ctx) => getRecoveredSales(d, actorOf(ctx), Number(q(ctx, 'limit') ?? 10)), A);
  // assinatura
  r.get('/billing/subscription', (ctx) => getSubscription(d, actorOf(ctx)), O);
  r.put('/billing/plan', (ctx) => changePlan(d, actorOf(ctx), parse(s.object({ planId: s.string({ min: 1, max: 40 }) }), ctx.body).planId), O);
  // cobrança pela Lastlink: cartão (checkout dela, renovação automática) ou Pix (com desconto, gerado a cada ciclo)
  const CK = s.object({ planId: s.string({ min: 1, max: 40 }), months: s.number({ int: true, min: 1, max: 12 }), method: s.enum(['card', 'pix'] as const), couponCode: s.optional(s.string({ max: 25 })), document: s.optional(s.string({ max: 20 })), name: s.optional(s.string({ max: 80 })) });
  r.get('/billing/options', () => billingOptions(d), O);
  r.get('/public/plans', () => publicPlans(d), { auth: 'none', rateLimit: 'refresh' });
  r.get('/billing/status', (ctx) => billingStatus(d, actorOf(ctx).tenantId!), O);
  r.post('/billing/quote', (ctx) => quoteCheckout(d, actorOf(ctx), parse(CK, ctx.body) as any), O);
  r.post('/billing/checkout', (ctx) => startCheckout(d, actorOf(ctx), parse(CK, ctx.body) as any), O);
  r.post('/billing/invoices/:id/pix', (ctx) => refreshPix(d, actorOf(ctx), ctx.params.id, parse(s.object({ document: s.optional(s.string({ max: 20 })) }), ctx.body ?? {}).document), O);
  r.post('/billing/cancel', (ctx) => cancelSubscription(d, actorOf(ctx)), O);
  r.post('/billing/resume', (ctx) => resumeSubscription(d, actorOf(ctx)), O);
  r.put('/billing/overage-policy', (ctx) => setOveragePolicy(d, actorOf(ctx), parse(s.object({ policy: s.enum(['charge_extra', 'pause_ai'] as const) }), ctx.body).policy), O);
  r.get('/billing/invoices', (ctx) => listInvoices(d, actorOf(ctx)), O);
  // configurações
  r.get('/settings', (ctx) => getSettings(d, actorOf(ctx)), A);
  r.put('/settings', (ctx) => updateSettings(d, actorOf(ctx), parse(s.object({ storeName: s.optional(s.string({ min: 1, max: 80 })), hours: s.optional(s.object({ weekdays: s.optional(str(20)), saturday: s.optional(str(20)), outOfHours: s.optional(s.enum(['normal', 'agenda', 'silencio'] as const)) })), notifications: s.optional(s.record(s.boolean())), recovery: s.optional(s.object({ firstFollowupHours: s.optional(s.number({ int: true })), maxAttempts: s.optional(s.number({ int: true })), couponOnSecond: s.optional(s.boolean()), humanAfterThird: s.optional(s.boolean()) })) }), ctx.body) as any), O);
  r.get('/quick-replies', (ctx) => listQuickReplies(d, actorOf(ctx)), A);
  r.post('/quick-replies', (ctx) => { ctx.res.statusCode = 201; return addQuickReply(d, actorOf(ctx), parse(s.object({ shortcut: s.string({ min: 1, max: 31 }), text: s.string({ min: 1, max: 1000 }) }), ctx.body)); }, O);
  r.get('/team', (ctx) => getTeam(d, actorOf(ctx)), A);
  // a dona cria as contas da equipe e escolhe as filas e os chips de cada pessoa
  const perms = s.optional(s.object({ queues: s.optional(s.nullable(s.array(s.string({ max: 60 }), { max: 100 }))), chips: s.optional(s.nullable(s.array(s.string({ max: 60 }), { max: 20 }))), seeAll: s.optional(s.boolean()) }));
  r.post('/team/members', (ctx) => { ctx.res.statusCode = 201; return createMember(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 80 }), email: s.email(), password: s.string({ min: 1, max: 200, trim: false }), role: s.optional(s.enum(['owner', 'agent'] as const)), perms }), ctx.body) as any); }, O);
  r.patch('/team/members/:id', (ctx) => updateMember(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), parse(s.object({ name: s.optional(s.string({ min: 1, max: 80 })), role: s.optional(s.enum(['owner', 'agent'] as const)), active: s.optional(s.boolean()), perms }), ctx.body) as any), O);
  r.post('/team/members/:id/password', (ctx) => setMemberPassword(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), parse(s.object({ password: s.string({ min: 1, max: 200, trim: false }) }), ctx.body).password), O);
  r.post('/team', (ctx) => { ctx.res.statusCode = 201; return inviteMember(d, actorOf(ctx), parse(s.object({ email: s.email(), role: s.optional(s.enum(['owner', 'agent'] as const)) }), ctx.body)); }, O);
  // ---------- Disparos (a dona monta; cada mensagem sai no ritmo humano, com limite por dia em cada chip) ----------
  const ids = s.array(s.string({ max: 60 }), { max: 100 });
  const audience = s.optional(s.object({ segments: s.optional(ids), queues: s.optional(ids), tags: s.optional(ids), chips: s.optional(ids),
    lastContact: s.optional(s.object({ kind: s.enum(['any', 'within', 'over'] as const), days: s.number({ int: true, min: 0, max: 3650 }) })),
    source: s.optional(s.enum(['base', 'list'] as const)), listName: s.optional(s.nullable(s.string({ max: 120 }))), listConsent: s.optional(s.boolean()) }));
  const int = (max: number) => s.optional(s.number({ int: true, min: 0, max }));
  const pace = s.optional(s.object({ dailyLimit: int(10000), windowStart: int(1440), windowEnd: int(1440), days: s.optional(s.array(s.number({ int: true, min: 0, max: 6 }), { max: 7 })),
    gapMinS: int(100000), gapMaxS: int(100000), skipRecentDays: int(365) }));
  const messages = s.array(s.string({ max: 4000 }), { max: 10 });
  const campaign = s.object({ name: s.optional(s.string({ max: 120 })), messages: s.optional(messages), optOutHint: s.optional(s.boolean()), audience, pace });
  const cid = (ctx: { params: Record<string, string> }) => String(ctx.params.id).slice(0, 60);
  // agenda de reuniões: regras (duração, dias, horários), Google Agenda, Calendly e as reuniões marcadas
  const hhmm = () => s.string({ min: 5, max: 5 });
  r.get('/agenda', (ctx) => getAgenda(d, actorOf(ctx)), O);
  r.put('/agenda', (ctx) => updateAgendaRules(d, actorOf(ctx), parse(s.object({ rules: s.object({
    enabled: s.optional(s.boolean()), durationMin: s.optional(s.number({ int: true, min: 15, max: 240 })), bufferMin: s.optional(s.number({ int: true, min: 0, max: 120 })),
    days: s.optional(s.array(s.number({ int: true, min: 0, max: 6 }), { max: 7 })), start: s.optional(hhmm()), end: s.optional(hhmm()),
    lunch: s.optional(s.nullable(s.object({ start: hhmm(), end: hhmm() }))), minNoticeMin: s.optional(s.number({ int: true, min: 0, max: 10080 })),
    horizonDays: s.optional(s.number({ int: true, min: 1, max: 60 })), stepMin: s.optional(s.number({ int: true, min: 15, max: 60 })), offer: s.optional(s.number({ int: true, min: 1, max: 4 })),
    maxPerDay: s.optional(s.nullable(s.number({ int: true, min: 1, max: 20 }))), title: s.optional(s.string({ max: 80 })), link: s.optional(s.string({ max: 300 })),
    tagOnBook: s.optional(s.nullable(s.string({ max: 60 }))), notes: s.optional(s.string({ max: 280 })),
  }) }), ctx.body).rules), O);
  r.put('/agenda/google', (ctx) => setGoogleCalendar(d, actorOf(ctx), parse(s.object({ mode: s.nullable(s.enum(['service', 'ics'] as const)), calendarId: s.optional(s.string({ max: 200 })), icsUrl: s.optional(s.string({ max: 1000 })) }), ctx.body)), O);
  r.put('/agenda/calendly', (ctx) => setCalendly(d, actorOf(ctx), parse(s.object({ token: s.optional(s.nullable(s.string({ max: 2000 }))), eventType: s.optional(s.nullable(s.string({ max: 300 }))) }), ctx.body)), O);
  r.get('/agenda/slots', (ctx) => previewSlots(d, String(actorOf(ctx).tenantId)), A);
  r.delete('/appointments/:id', (ctx) => cancelAppointment(d, actorOf(ctx), String(ctx.params.id).slice(0, 60)), A);
  r.post('/conversations/:id/appointments', (ctx) => bookFromPanel(d, guardConv(ctx), ctx.params.id, parse(s.object({ start: s.string({ min: 16, max: 25 }) }), ctx.body).start), A);
  r.get('/campaigns', (ctx) => listCampaigns(d, actorOf(ctx)), O);
  r.post('/campaigns', (ctx) => { ctx.res.statusCode = 201; return createCampaign(d, actorOf(ctx), parse(campaign, ctx.body ?? {}) as any); }, O);
  r.post('/campaigns/audience', (ctx) => previewAudience(d, actorOf(ctx), parse(s.object({ audience, pace, campaignId: s.optional(s.string({ max: 60 })) }), ctx.body ?? {}) as any), O);
  r.post('/campaigns/render', (ctx) => renderSamples(d, actorOf(ctx), parse(s.object({ messages, optOutHint: s.optional(s.boolean()) }), ctx.body)), O);
  r.get('/campaigns/:id', (ctx) => getCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.patch('/campaigns/:id', (ctx) => updateCampaign(d, actorOf(ctx), cid(ctx), parse(campaign, ctx.body ?? {}) as any), O);
  r.delete('/campaigns/:id', (ctx) => deleteCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.post('/campaigns/:id/start', (ctx) => startCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.post('/campaigns/:id/pause', (ctx) => pauseCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.post('/campaigns/:id/resume', (ctx) => resumeCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.post('/campaigns/:id/cancel', (ctx) => cancelCampaign(d, actorOf(ctx), cid(ctx)), O);
  r.post('/campaigns/:id/duplicate', (ctx) => { ctx.res.statusCode = 201; return duplicateCampaign(d, actorOf(ctx), cid(ctx)); }, O);
  // lista CSV do disparo (telefone e nome). O backend acha as colunas e valida os números.
  r.post('/campaigns/:id/list', (ctx) => uploadCampaignList(d, actorOf(ctx), cid(ctx), parse(s.object({ csv: s.string({ max: 2_000_000, trim: false }), fileName: s.optional(s.string({ max: 120 })) }), ctx.body) as any), O);
  r.delete('/campaigns/:id/list', (ctx) => removeCampaignList(d, actorOf(ctx), cid(ctx)), O);
  // linha do tempo do disparo: marcos (começou, pausou, lista enviada…) e envios com a primeira resposta
  r.get('/campaigns/:id/timeline', (ctx) => getTimeline(d, actorOf(ctx), cid(ctx), { before: Number(ctx.query.get('before')) || null, limit: Number(ctx.query.get('limit')) || 30 }), O);
  // lista completa de leads do disparo (pending + sent + failed + skipped), com filtro por status e paginação
  r.get('/campaigns/:id/leads', (ctx) => getLeads(d, actorOf(ctx), cid(ctx), { status: ctx.query.get('status'), cursor: ctx.query.get('cursor'), limit: Number(ctx.query.get('limit')) || 50 }), O);
  r.put('/customers/:id/opt-out', (ctx) => setCustomerOptOut(d, actorOf(ctx), String(ctx.params.id).slice(0, 60), parse(s.object({ out: s.boolean() }), ctx.body).out), A);
}
