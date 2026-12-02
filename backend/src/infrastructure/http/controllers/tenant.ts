import type { Router } from '../router';
import { billingOptions, publicPlans, quoteCheckout, startCheckout, refreshPix, cancelSubscription, resumeSubscription, billingStatus } from '../../../application/billing/checkout';
import type { Deps } from '../../../application/shared';
import { s, parse } from '../validation';
import { actorOf, q, OWNER_AGENT, OWNER } from './common';
import { getOnboarding, updateOnboarding } from '../../../application/onboarding/onboarding';
import { createInstance, getQr, getStatus, disconnect, simulateScan } from '../../../application/whatsapp/instance';
import { syncWhatsAppHistory } from '../../../application/whatsapp/syncHistory';
import { setWhatsAppMode, pairConnector, unpairConnector } from '../../../application/whatsapp/bridge';
import { getHud } from '../../../application/reports/getHud';
import { avatarImage } from '../../../application/whatsapp/avatars';
import { listAudioLibrary, uploadAudio, deleteAudio, restoreDefaultAudios, uploadProductImage, removeProductImage, mediaFile } from '../../../application/media/media';
import { listTags, createTag, deleteTag, setConversationTags } from '../../../application/conversations/tags';
import { DomainError } from '../../../domain/errors';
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
import { getSettings, updateSettings, listQuickReplies, addQuickReply, listTeam, inviteMember } from '../../../application/settings/settings';

const A = { roles: [...OWNER_AGENT] };
const O = { roles: [...OWNER] };
const str = (max = 200) => s.string({ max });

const condition = s.object({ join: s.enum(['SE', 'E', 'OU'] as const), field: s.enum(['total_spent', 'first_seen', 'orders', 'last_customer_reply', 'product_mentioned', 'tag', 'recovery_status'] as const), op: s.enum(['gt', 'lt', 'eq', 'within_last', 'more_than_ago', 'exists', 'contains'] as const), value: str(60) });
const step = s.object({ when: str(20), action: s.enum(['ai_reply', 'ai_followup', 'offer_coupon', 'assign_agent', 'reactivation'] as const), what: str(80), detail: s.string({ max: 200, min: 0 }) });
const queueBody = { name: s.string({ min: 1, max: 60 }), color: s.optional(str(20)), summary: s.optional(str(120)), active: s.optional(s.boolean()), marksRecovery: s.optional(s.boolean()), conditions: s.array(condition, { max: 10 }), steps: s.array(step, { max: 10 }) };
const list = (max = 30) => s.array(s.string({ max: 200 }), { max });
const aiProfileSchema = s.object({
  assistantName: s.optional(s.string({ min: 1, max: 40 })), persona: s.optional(str(600)), storeDescription: s.optional(str(1000)), businessContext: s.optional(str(3000)),
  tone: s.optional(s.enum(['amigavel', 'formal', 'direto'] as const)), useEmojis: s.optional(s.boolean()), length: s.optional(s.enum(['curtas', 'medias', 'detalhadas'] as const)), address: s.optional(s.enum(['voce', 'senhor'] as const)),
  business: s.optional(s.object({ sells: s.optional(str(600)), deadlines: s.optional(str(300)), shipping: s.optional(str(300)), payment: s.optional(str(300)), exchanges: s.optional(str(300)), hours: s.optional(str(120)), address: s.optional(str(200)) })),
  alwaysDo: s.optional(list()), neverDo: s.optional(list()), forbiddenTopics: s.optional(list()),
  limits: s.optional(s.object({ maxDiscountPct: s.optional(s.number({ min: 0, max: 50 })), canNegotiateShipping: s.optional(s.boolean()), canReserve: s.optional(s.boolean()), reserveHours: s.optional(s.number({ int: true, min: 0, max: 168 })), canSendPix: s.optional(s.boolean()), canOfferCoupon: s.optional(s.boolean()), autoReply: s.optional(s.boolean()) })),
  handoff: s.optional(s.object({ onExplicitRequest: s.optional(s.boolean()), onComplaint: s.optional(s.boolean()), aboveValueCents: s.optional(s.nullable(s.number({ int: true, min: 0, max: 100_000_000 }))), onAngry: s.optional(s.boolean()), keywords: s.optional(list(20)) })),
  examples: s.optional(s.array(s.object({ q: s.string({ min: 1, max: 500 }), a: s.string({ min: 1, max: 1000 }) }), { max: 20 })),
  messages: s.optional(s.object({ greeting: s.optional(str(500)), outOfHours: s.optional(str(500)), followup1: s.optional(str(500)), followup2: s.optional(str(500)), followup3: s.optional(str(500)) })),
  imageToText: s.optional(s.object({ enabled: s.boolean(), provider: s.enum(['google_vision', 'gemini_vision', 'mock'] as const) })),
});

export function tenantRoutes(r: Router, d: Deps) {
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
  r.post('/whatsapp/bridge/unpair', (ctx) => unpairConnector(d, actorOf(ctx)), O);
  r.post('/whatsapp/sync', (ctx) => { const a = actorOf(ctx); return syncWhatsAppHistory(d, a.tenantId!, a); }, O);
  // biblioteca de áudios por categoria (a IA e o fluxo sorteiam um) e fotos de produto (a IA envia quando pedem)
  r.get('/audios', (ctx) => listAudioLibrary(d, actorOf(ctx)), A);
  r.post('/audios', (ctx) => { ctx.res.statusCode = 201; return uploadAudio(d, actorOf(ctx), parse(s.object({ category: s.string({ min: 1, max: 40 }), name: s.optional(s.string({ max: 80 })), mime: s.string({ min: 1, max: 60 }), dataBase64: s.string({ min: 1, max: 3_000_000, trim: false }), durationMs: s.optional(s.number({ int: true, min: 0, max: 600_000 })), transcript: s.optional(s.string({ max: 300 })) }), ctx.body) as any); }, { ...O, bodyLimit: 3 * 1024 * 1024 });
  r.delete('/audios/:id', (ctx) => deleteAudio(d, actorOf(ctx), ctx.params.id), O);
  r.post('/audios/defaults', (ctx) => restoreDefaultAudios(d, actorOf(ctx)), O);
  r.post('/products/:id/image', (ctx) => uploadProductImage(d, actorOf(ctx), ctx.params.id, parse(s.object({ mime: s.string({ min: 1, max: 40 }), dataBase64: s.string({ min: 1, max: 1_500_000, trim: false }), applyToSizes: s.optional(s.boolean()) }), ctx.body) as any), { ...O, bodyLimit: 2 * 1024 * 1024 });
  r.delete('/products/:id/image', (ctx) => removeProductImage(d, actorOf(ctx), ctx.params.id), O);
  for (const kind of ['audio', 'product'] as const) {
    r.get(`/media/${kind === 'audio' ? 'audios' : 'products'}/:id`, (ctx) => {
      const f = mediaFile(d, kind, q(ctx, 't') ?? '', ctx.params.id, q(ctx, 'v') ?? '', q(ctx, 's') ?? '');
      if (!f) throw new DomainError('NOT_FOUND', 'Arquivo não encontrado');
      ctx.res.writeHead(200, { 'content-type': f.mime, 'content-length': String(f.data.byteLength), 'cache-control': 'private, max-age=604800, immutable' });
      ctx.res.end(Buffer.from(f.data));
      return undefined;
    }, { auth: 'none' });
  }
  // etiquetas de conversa (nome e cor)
  r.get('/tags', (ctx) => listTags(d, actorOf(ctx)), A);
  r.post('/tags', (ctx) => { ctx.res.statusCode = 201; return createTag(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 1, max: 40 }), color: s.optional(s.string({ max: 40 })) }), ctx.body) as any); }, A);
  r.delete('/tags/:id', (ctx) => deleteTag(d, actorOf(ctx), ctx.params.id), A);
  r.put('/conversations/:id/tags', (ctx) => setConversationTags(d, actorOf(ctx), ctx.params.id, parse(s.object({ tagIds: s.array(s.string({ max: 40 }), { max: 10 }) }), ctx.body).tagIds as string[]), A);
  // foto de perfil: <img> não manda token, então vale a assinatura do link (gerado só para quem está logado na loja)
  r.get('/media/avatars/:id', (ctx) => {
    const img = avatarImage(d, q(ctx, 't') ?? '', ctx.params.id, q(ctx, 'v') ?? '', q(ctx, 's') ?? '');
    if (!img) throw new DomainError('NOT_FOUND', 'Foto não encontrada');
    ctx.res.writeHead(200, { 'content-type': img.mime, 'content-length': String(img.data.byteLength), 'cache-control': 'private, max-age=604800, immutable' });
    ctx.res.end(Buffer.from(img.data));
    return undefined;
  }, { auth: 'none' });
  // conversas
  r.get('/conversations', (ctx) => listConversations(d, actorOf(ctx), { queue: q(ctx, 'queue'), status: q(ctx, 'status'), q: q(ctx, 'q'), cursor: q(ctx, 'cursor'), limit: Number(q(ctx, 'limit') ?? 50) }), A);
  r.get('/conversations/:id', (ctx) => getConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/read', (ctx) => markRead(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/messages', (ctx) => sendAgentMessage(d, actorOf(ctx), ctx.params.id, parse(s.object({ text: s.string({ min: 1, max: 4000 }) }), ctx.body).text), A);
  r.post('/conversations/:id/assume', (ctx) => assumeConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/release', (ctx) => releaseConversation(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/mark-recovered', (ctx) => markRecovered(d, actorOf(ctx), ctx.params.id, parse(s.object({ amountCents: s.number({ int: true, min: 1, max: 100_000_000 }), items: s.optional(s.array(s.object({ productId: s.string({ max: 60 }), qty: s.number({ int: true, min: 1, max: 1000 }) }), { max: 20 })), paymentMethod: s.optional(s.string({ max: 30 })) }), ctx.body)), A);
  r.post('/conversations/:id/recovery-flow', (ctx) => sendToRecoveryFlow(d, actorOf(ctx), ctx.params.id), A);
  r.post('/conversations/:id/status', (ctx) => setRecoveryStatus(d, actorOf(ctx), ctx.params.id, parse(s.object({ status: s.enum(['in_recovery'] as const) }), ctx.body).status), A);
  // clientes
  r.get('/customers', (ctx) => listCustomers(d, actorOf(ctx), { segment: q(ctx, 'segment'), q: q(ctx, 'q'), cursor: q(ctx, 'cursor'), limit: Number(q(ctx, 'limit') ?? 50) }), A);
  r.get('/customers/:id', (ctx) => getCustomer(d, actorOf(ctx), ctx.params.id), A);
  r.patch('/customers/:id', (ctx) => updateCustomer(d, actorOf(ctx), ctx.params.id, parse(s.object({ name: s.optional(s.string({ min: 1, max: 80 })), email: s.optional(s.nullable(s.string({ max: 254 }))), city: s.optional(s.nullable(str(80))), tags: s.optional(s.array(s.string({ max: 30 }), { max: 20 })), preferences: s.optional(s.nullable(str(500))) }), ctx.body)), A);
  r.post('/customers/:id/notes', (ctx) => addCustomerNote(d, actorOf(ctx), ctx.params.id, parse(s.object({ text: s.string({ min: 1, max: 2000 }) }), ctx.body).text), A);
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
  r.put('/flow', (ctx) => {
    const g = ctx.body?.graph;
    if (!g || !Array.isArray(g.nodes) || !Array.isArray(g.edges)) throw new DomainError('VALIDATION', 'Envie o fluxo com blocos e setas');
    const clean = {
      nodes: g.nodes.map((n: any) => ({ id: String(n?.id ?? ''), type: String(n?.type ?? ''), x: Math.round(Number(n?.x) || 0), y: Math.round(Number(n?.y) || 0), data: n?.data && typeof n.data === 'object' && !Array.isArray(n.data) ? Object.fromEntries(Object.entries(n.data).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)).map(([k, v]) => [k.slice(0, 30), typeof v === 'string' ? v.slice(0, 300) : v])) : {} })),
      edges: g.edges.map((e: any) => ({ id: String(e?.id ?? '').slice(0, 60), from: String(e?.from ?? ''), to: String(e?.to ?? '') })),
    };
    return saveFlow(d, actorOf(ctx), clean as any);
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
  r.get('/team', (ctx) => listTeam(d, actorOf(ctx)), A);
  r.post('/team', (ctx) => { ctx.res.statusCode = 201; return inviteMember(d, actorOf(ctx), parse(s.object({ email: s.email(), role: s.optional(s.enum(['owner', 'agent'] as const)) }), ctx.body)); }, O);
}
