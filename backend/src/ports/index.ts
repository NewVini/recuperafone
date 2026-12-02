/**
 * Portas (interfaces) da arquitetura hexagonal. A camada de aplicação depende só destas interfaces;
 * os adaptadores concretos ficam em infrastructure/ e são ligados no composition root (main.ts).
 */
import type * as E from '../domain/entities';
import type { DomainEvent, WhatsAppEvent, WhatsAppHistory } from '../domain/events';
import type { FlowGraph } from '../domain/flow';
import type { AIProfile } from '../domain/aiProfile';
import type { Plan } from '../domain/plans';
import type * as B from '../domain/billing';

export interface Page<T> { items: T[]; nextCursor: string | null }

/** API da Lastlink (gateway de pagamento do SaaS): catálogo, cupons, cobranças Pix, webhooks. Respostas no formato dela. */
export interface LastlinkApi {
  accessToken(): Promise<string>;
  products(cursor?: string): Promise<any>; createProduct(title: string, idem: string): Promise<any>; setProductImage(productId: string, bytes: Uint8Array, filename: string, mime?: string): Promise<any>; wallets(): Promise<any>;
  offers(code?: string, cursor?: string): Promise<any>; offer(offerId: string): Promise<any>; createOffer(body: Record<string, unknown>, idem: string): Promise<any>;
  patchOffer(offerId: string, body: Record<string, unknown>): Promise<any>; addPlan(offerId: string, body: Record<string, unknown>, idem: string): Promise<any>; deactivatePlan(offerId: string, planId: string): Promise<any>;
  coupons(offerId: string): Promise<any>; createCoupon(body: Record<string, unknown>): Promise<any>; patchCoupon(couponId: string, body: Record<string, unknown>): Promise<any>; deleteCoupon(couponId: string): Promise<any>;
  createCharge(body: Record<string, unknown>, idem: string): Promise<any>; charge(chargeId: string): Promise<any>; cancelCharge(chargeId: string): Promise<any>; refundCharge(chargeId: string, autoApprove?: boolean): Promise<any>;
  webhooks(): Promise<any>; createWebhook(url: string, events: string[]): Promise<any>; deleteWebhook(id: string): Promise<any>;
}

/** Cobrança do SaaS (planos, assinaturas e faturas na Lastlink, cupons, afiliados, comissões, ajustes). */
export interface BillingRepository {
  planConfig(planId: string): B.PlanBilling | null; planConfigs(): B.PlanBilling[]; savePlanConfig(c: B.PlanBilling): void;
  sub(tenantId: string): B.SubBilling | null; subs(): B.SubBilling[]; subByProviderRef(ref: string): B.SubBilling | null; saveSub(s: B.SubBilling): void;
  inv(invoiceId: string): B.InvBilling | null; invByCharge(chargeId: string): B.InvBilling | null; invsByTenant(tenantId: string): B.InvBilling[]; pendingCharges(): B.InvBilling[]; saveInv(i: B.InvBilling): void;
  coupons(): B.Coupon[]; coupon(id: string): B.Coupon | null; couponByCode(code: string): B.Coupon | null; saveCoupon(c: B.Coupon): void; bumpRedemption(id: string): void;
  affiliates(): B.Affiliate[]; affiliate(id: string): B.Affiliate | null; affiliateByCode(code: string): B.Affiliate | null; saveAffiliate(a: B.Affiliate): void; bumpClicks(id: string): void;
  commissions(f?: { affiliateId?: string; status?: string; tenantId?: string }): B.Commission[]; commissionByInvoice(invoiceId: string): B.Commission | null; saveCommission(c: B.Commission): void;
  setting<T>(key: string): T | null; saveSetting(key: string, value: unknown, at: number): void;
  eventSeen(id: string): boolean; saveEvent(e: { id: string; source: string; type: string; tenantId: string | null; result: string; payload: unknown; at: number }): void;
  events(limit: number): { id: string; source: string; type: string; tenantId: string | null; result: string; at: number }[];
  session(id: string): B.CheckoutSession | null; lastSession(tenantId: string): B.CheckoutSession | null; saveSession(s: B.CheckoutSession): void;
}

// ---------- Infra genérica ----------
export interface Clock { now(): number }
export interface IdGenerator { next(prefix: string): string }
export interface UnitOfWork { transaction<T>(fn: () => T): T }
export interface EventBus {
  publish(e: DomainEvent): void;
  subscribe(handler: (e: DomainEvent) => void): () => void;
}
export interface Logger { info(msg: string, meta?: Record<string, unknown>): void; warn(msg: string, meta?: Record<string, unknown>): void; error(msg: string, meta?: Record<string, unknown>): void }

// ---------- Segurança ----------
export interface PasswordHasher { hash(pw: string): Promise<string>; verify(pw: string, hash: string): Promise<boolean> }
export interface TokenClaims { sub: string; tid: string | null; role: E.Role; iat: number; exp: number; iss: string; aud: string }
export interface TokenService { sign(claims: Omit<TokenClaims, 'iat' | 'exp' | 'iss' | 'aud'>, ttlSec: number): string; verify(token: string): TokenClaims }
export interface SecretCipher { encrypt(plain: string): string; decrypt(enc: string): string }

// ---------- Repositórios (todas as consultas recebem tenantId) ----------
export interface TenantRepository {
  get(id: string): E.Tenant | null; getByKey(key: string): E.Tenant | null; insert(t: E.Tenant): void; update(t: E.Tenant): void;
  list(opts: { q?: string; limit: number; cursor?: string | null; filter?: string }): Page<E.Tenant>;
  all(): E.Tenant[]; delete(id: string): void;
}
export interface UserRepository {
  get(id: string): E.User | null; getByEmail(email: string): E.User | null; getByPhone(phone: string): E.User | null;
  insert(u: E.User): void; update(u: E.User): void; listByTenant(tenantId: string): E.User[];
}
export interface SessionRepository {
  insert(s: { id: string; userId: string; tokenHash: string; csrfHash: string; family: string; expiresAt: number; createdAt: number }): void;
  getByHash(tokenHash: string): { id: string; userId: string; tokenHash: string; csrfHash: string; family: string; expiresAt: number; revokedAt: number | null; replacedBy: string | null } | null;
  revoke(id: string, at: number, replacedBy?: string | null): void; revokeFamily(family: string, at: number): void; revokeUser(userId: string, at: number): void;
}
export interface OtpRepository {
  insert(o: { id: string; phone: string; codeHash: string; expiresAt: number; createdAt: number }): void;
  latest(phone: string): { id: string; phone: string; codeHash: string; expiresAt: number; attempts: number; usedAt: number | null } | null;
  bump(id: string): void; markUsed(id: string, at: number): void;
}
export interface PlanRepository { list(): Plan[]; get(id: string): Plan | null; upsert(p: Plan): void; countTenants(planId: string): number }
export interface SubscriptionRepository { get(tenantId: string): E.Subscription | null; upsert(s: E.Subscription): void; all(): E.Subscription[] }
export interface InvoiceRepository {
  listByTenant(tenantId: string): E.Invoice[]; listAll(filter?: string): E.Invoice[]; get(id: string): E.Invoice | null;
  insert(i: E.Invoice): void; update(i: E.Invoice): void; findByPeriod(tenantId: string, period: string): E.Invoice | null;
}
export interface InstanceRepository {
  getByTenant(tenantId: string): E.WhatsAppInstance | null; getByName(name: string): E.WhatsAppInstance | null; get(id: string): E.WhatsAppInstance | null;
  touchSync(id: string, at: number): void; upsert(i: E.WhatsAppInstance): void; listAll(): E.WhatsAppInstance[];
  /** campos do modo navegador: não são tocados pelo upsert */
  setMode(id: string, mode: E.WhatsAppMode): void;
  setConnector(id: string, c: { hash?: string | null; seenAt?: number | null; ip?: string | null; version?: string | null }): void;
  getByConnectorHash(hash: string): E.WhatsAppInstance | null;
}
export interface CustomerFilter { segment?: string; q?: string; limit: number; cursor?: string | null }
export interface CustomerRepository {
  get(tenantId: string, id: string): E.Customer | null; getByPhone(tenantId: string, phone: string): E.Customer | null;
  insert(c: E.Customer): void; update(c: E.Customer): void; delete(tenantId: string, id: string): void;
  getAvatar(tenantId: string, customerId: string): { mime: string; data: Uint8Array } | null;
  setAvatar(tenantId: string, customerId: string, avatar: { mime: string; data: Uint8Array } | null, at: number): void;
  list(tenantId: string, f: CustomerFilter): Page<E.Customer> & { total: number };
  all(tenantId: string): E.Customer[]; nextSeq(tenantId: string): number;
  addNote(n: E.CustomerNote): void; notes(tenantId: string, customerId: string): E.CustomerNote[];
  journey(tenantId: string, customerId: string): E.QueueJourneyEntry[]; addJourney(j: E.QueueJourneyEntry): void;
}
/** linha da lista de conversas: dados do cliente e a última mensagem (de qualquer lado) */
export type ConversationListRow = E.Conversation & { customerName: string; customerPhone: string; customerAvatarAt?: number | null; lastText?: string | null; lastDirection?: E.Direction | null };
export interface ConversationFilter { queue?: string; status?: string; q?: string; limit: number; cursor?: string | null; includeClosed?: boolean }
export interface ConversationRepository {
  get(tenantId: string, id: string): E.Conversation | null; openByCustomer(tenantId: string, customerId: string): E.Conversation | null;
  insert(c: E.Conversation): void; update(c: E.Conversation): void;
  list(tenantId: string, f: ConversationFilter): Page<ConversationListRow>;
  counts(tenantId: string, monthStart: number): Record<string, number>;
  byCustomer(tenantId: string, customerId: string): E.Conversation[]; deleteByCustomer(tenantId: string, customerId: string): void;
  messages(tenantId: string, conversationId: string): E.Message[]; addMessage(m: E.Message): void;
  /** mensagens recebidas por hora do dia (0–23, no fuso da loja) entre dois instantes */
  inboundByHour(tenantId: string, from: number, to: number, tzOffsetMin: number): number[];
  messageByExternalId(tenantId: string, externalId: string): E.Message | null;
  customersAskingFor(tenantId: string, productId: string, since: number): number; silentSince(tenantId: string, since: number, quietBefore: number): number; allOpen(tenantId: string): E.Conversation[];
  bump(tenantId: string, id: string): void;
}
export interface SaleRepository {
  insert(s: E.Sale): void; listRecovered(tenantId: string, limit: number): (E.Sale & { customerName: string })[];
  /** vendas (recuperadas e diretas) entre dois instantes, mais novas primeiro */
  range(tenantId: string, from: number, to: number): (E.Sale & { customerName: string })[];
  byCustomer(tenantId: string, customerId: string): E.Sale[]; byConversation(tenantId: string, conversationId: string): E.Sale[];
  deleteByCustomer(tenantId: string, customerId: string): void;
  recoveredCustomersSince(tenantId: string, since: number): number;
}
export interface ProductFilter { state?: string; q?: string; limit: number; cursor?: string | null }
export interface ProductRepository {
  get(tenantId: string, id: string): E.Product | null; getBySku(tenantId: string, sku: string): E.Product | null;
  insert(p: E.Product): void; update(p: E.Product): void; list(tenantId: string, f: ProductFilter): Page<E.Product> & { total: number; low: number; out: number; units: number; models: number };
  all(tenantId: string): E.Product[];
  /** rascunho de importação CSV (onboarding: arquivo escolhido mas ainda não importado) */
  saveDraft(tenantId: string, fileName: string, csv: string, at: number): void; getDraft(tenantId: string): { fileName: string; csv: string; createdAt: number } | null; clearDraft(tenantId: string): void;
  /** Decremento condicional (stock >= qty) — garante atomicidade mesmo com concorrência. */
  decrementIfAvailable(tenantId: string, id: string, qty: number, at: number): boolean;
  addMovement(m: E.StockMovement): void; movements(tenantId: string, limit: number, productId?: string): E.StockMovement[];
}
export interface QueueRepository { list(tenantId: string): E.Queue[]; get(tenantId: string, id: string): E.Queue | null; getByKey(tenantId: string, key: string): E.Queue | null; insert(q: E.Queue): void; update(q: E.Queue): void; delete(tenantId: string, id: string): void; journeyCounts(tenantId: string, since: number): Record<string, number> }
export type MediaFile = { mime: string; data: Uint8Array };
/** Fotos de produto e biblioteca de áudios (arquivos guardados no banco). */
export interface MediaRepository {
  setProductImage(tenantId: string, productId: string, img: MediaFile | null, at: number): void;
  getProductImage(tenantId: string, productId: string): MediaFile | null;
  /** produtos com foto → quando a foto foi trocada (versão do link) */
  productImageVersions(tenantId: string): Map<string, number>;
  addAudio(a: E.AudioClip & { data: Uint8Array }): void;
  listAudios(tenantId: string): E.AudioClip[];
  getAudio(tenantId: string, id: string): (E.AudioClip & { data: Uint8Array }) | null;
  deleteAudio(tenantId: string, id: string): void;
}
/** Etiquetas de conversa. */
export interface TagRepository {
  list(tenantId: string): E.Tag[]; get(tenantId: string, id: string): E.Tag | null; insert(t: E.Tag): void; delete(tenantId: string, id: string): void;
  forConversations(tenantId: string, conversationIds: string[]): Map<string, E.Tag[]>;
  setForConversation(tenantId: string, conversationId: string, tagIds: string[]): void;
}
/** Desenho do flow builder (blocos e setas) por loja. */
export interface FlowRepository { get(tenantId: string): { graph: FlowGraph; updatedAt: number } | null; save(tenantId: string, graph: FlowGraph, at: number): void }
export interface JobRepository {
  insert(j: E.Job): void; due(now: number, limit: number): E.Job[]; markRunning(id: string): boolean; complete(id: string): void; fail(id: string, err: string, retryAt: number | null): void;
  reschedule(id: string, runAt: number): void;
  cancelForConversation(tenantId: string, conversationId: string): void; pendingForConversation(tenantId: string, conversationId: string): E.Job[];
}
export interface AIProfileRepository {
  getProfile(tenantId: string): AIProfile | null; saveProfile(tenantId: string, p: AIProfile, at: number): void;
  getProvider(tenantId: string): E.AIProviderConfig | null; saveProvider(c: E.AIProviderConfig): void;
}
export interface SettingsRepository {
  quickReplies(tenantId: string): E.QuickReply[]; addQuickReply(q: E.QuickReply): void;
  invites(tenantId: string): E.Invite[]; addInvite(i: E.Invite): void;
}
export interface StatsRepository {
  bump(tenantId: string, day: string, delta: Partial<Omit<E.DailyStats, 'tenantId' | 'day'>>): void;
  range(tenantId: string, fromDay: string, toDay: string): E.DailyStats[];
  leadSeen(tenantId: string, month: string, phoneHash: string): boolean; addLead(tenantId: string, month: string, phoneHash: string, at: number): void;
  leadCount(tenantId: string, month: string): number;
  platformMetrics(month: string): Record<string, any> | null; savePlatformMetrics(month: string, data: Record<string, any>): void;
  deleteLeadsByHash(tenantId: string, phoneHash: string): void;
}
export interface AuditRepository { insert(a: E.AuditEntry): void; list(opts: { tenantId?: string | null; limit: number }): E.AuditEntry[] }
export interface NonceRepository { seen(source: string, nonce: string): boolean; add(source: string, nonce: string, at: number): void; purgeBefore(at: number): void }

/** Centro de segurança: eventos, firewall da aplicação, 2FA, sessões e contas desativadas. */
export interface SecurityEvent { id: string; at: number; type: string; severity: 'info' | 'warn' | 'high' | 'critical'; ip: string | null; userId: string | null; email: string | null; path: string | null; detail: Record<string, unknown> }
export interface SecurityEventFilter { type?: string; severity?: string; minSeverity?: string[]; ip?: string; q?: string; since?: number; before?: number; limit: number }
export interface IpRule { id: string; cidr: string; action: 'block' | 'allow'; scope: 'all' | 'admin'; reason: string | null; source: 'manual' | 'auto'; createdBy: string | null; createdAt: number; expiresAt: number | null; hits: number; lastHitAt: number | null }
export interface MfaRecord { userId: string; secretEnc: string; enabledAt: number | null; recovery: string[]; lastStep: number; createdAt: number }
export interface ActiveSession { id: string; userId: string; family: string; createdAt: number; expiresAt: number; ip: string | null; userAgent: string | null; mfa: boolean; name: string; email: string; role: string; tenantId: string | null }
export interface SecurityRepository {
  addEvent(e: SecurityEvent): void; listEvents(f: SecurityEventFilter): SecurityEvent[];
  countByType(since: number): { type: string; n: number }[]; countBySeverity(since: number): { severity: string; n: number }[];
  perHour(since: number, types: string[]): { hour: number; n: number }[]; topIps(since: number, types: string[], limit: number): { ip: string; n: number; last: number }[];
  pruneEvents(before: number): number;
  listRules(): IpRule[]; getRule(id: string): IpRule | null; addRule(r: IpRule): void; deleteRule(id: string): void; deleteExpiredRules(now: number): number; addRuleHits(id: string, n: number, at: number): void;
  getMfa(userId: string): MfaRecord | null; saveMfa(m: MfaRecord): void; deleteMfa(userId: string): void; mfaEnabledUserIds(): Set<string>;
  tagSession(tokenHash: string, ip: string | null, userAgent: string | null, mfa: boolean): void;
  activeSessions(now: number, opts: { role?: string; userId?: string; limit: number }): ActiveSession[];
  sessionById(id: string): { id: string; userId: string; family: string } | null; revokeAllSessions(at: number, role?: string): number;
  sessionMeta(id: string): { ip: string | null; userAgent: string | null; mfa: boolean } | null;
  dbStats(): { sizeBytes: number; freeBytes: number; counts: Record<string, number> }; quickCheck(): string; vacuumInto(path: string): void;
  isDisabled(userId: string): boolean; setDisabled(userId: string, at: number | null): void; disabledUserIds(): Set<string>; adminUsers(): string[];
}

export interface Repositories {
  tenants: TenantRepository; users: UserRepository; sessions: SessionRepository; otps: OtpRepository;
  plans: PlanRepository; subscriptions: SubscriptionRepository; invoices: InvoiceRepository; instances: InstanceRepository; billing: BillingRepository;
  customers: CustomerRepository; conversations: ConversationRepository; sales: SaleRepository; products: ProductRepository;
  queues: QueueRepository; flows: FlowRepository; media: MediaRepository; tags: TagRepository; jobs: JobRepository; ai: AIProfileRepository; settings: SettingsRepository; stats: StatsRepository;
  audit: AuditRepository; nonces: NonceRepository; security: SecurityRepository;
}

// ---------- Gateways externos ----------
export interface WhatsAppGateway {
  /** `token`: apikey da instância definida por nós, para os primeiros webhooks já chegarem autenticáveis. */
  createInstance(name: string, webhookUrl: string, token?: string): Promise<{ instanceName: string; token: string | null; qr: string | null }>;
  getQr(name: string): Promise<{ qr: string | null; pairingCode?: string | null }>;
  getStatus(name: string): Promise<'open' | 'close' | 'connecting'>;
  /** `typingMs`: tempo mostrando "digitando…" antes de entregar (humanização, evita padrão de robô). */
  sendText(name: string, toE164: string, text: string, opts?: { typingMs?: number }): Promise<{ externalId: string }>;
  /** Marca a mensagem recebida como lida (tique azul), como uma pessoa faria antes de responder. */
  markRead?(name: string, remoteJid: string, messageId: string): Promise<void>;
  sendImage(name: string, toE164: string, imageUrlOrBase64: string, caption?: string, mime?: string): Promise<{ externalId: string }>;
  /** Áudio como mensagem de voz (aparece "gravando áudio…" por `recordingMs` antes de chegar). */
  sendAudio?(name: string, toE164: string, base64: string, opts?: { recordingMs?: number }): Promise<{ externalId: string }>;
  disconnect(name: string): Promise<void>;
  parseWebhook(raw: unknown): WhatsAppEvent[];
  /** Conversas que o chip já tinha no WhatsApp (mensagens a partir de `since`, no máximo `maxMessages`). */
  fetchHistory?(name: string, opts: { since: number; maxMessages: number }): Promise<WhatsAppHistory>;
  /** Foto de perfil do contato (`jid`: "<id>@lid" ou só os dígitos do telefone); null se não houver ou for privada. */
  fetchProfilePicture?(name: string, jid: string): Promise<{ mime: string; data: Uint8Array } | null>;
}

/** Ordem para a extensão executar no WhatsApp Web da loja. */
export interface BridgeCommand { id: string; type: 'send_text' | 'send_image' | 'send_audio' | 'read' | 'history' | 'avatar'; args: Record<string, unknown> }
/** O que a extensão conta de si a cada contato. `waState`: logado no WhatsApp Web ou esperando o QR. */
export interface BridgeHello { waState: 'connected' | 'qr' | 'loading'; number: string | null; pushName?: string | null; version?: string | null }
/** Canal servidor ↔ extensão (WhatsApp rodando no navegador da loja). */
export interface BrowserBridge {
  hello(instanceName: string, info: BridgeHello): void;
  poll(instanceName: string, waitMs: number): Promise<BridgeCommand[]>;
  results(instanceName: string, list: { id: string; ok: boolean; data?: any; error?: string }[]): void;
  isOnline(instanceName: string): boolean;
  info(instanceName: string): { online: boolean; lastSeen: number | null; hello: BridgeHello | null };
}

export interface LLMMessage { role: 'user' | 'assistant'; content: string }
export interface LLMTool { name: string; description: string; parameters: Record<string, unknown> }
export interface LLMImage { mimeType: string; base64: string }
export interface LLMRequest { system: string; messages: LLMMessage[]; tools?: LLMTool[]; images?: LLMImage[]; temperature?: number; model?: string }
export interface LLMResponse { text: string; toolCalls?: { name: string; args: Record<string, unknown> }[]; usage: { inputTokens: number; outputTokens: number } }
export interface LLMProvider { readonly name: string; generate(req: LLMRequest): Promise<LLMResponse> }
export interface LLMProviderFactory { forTenant(tenantId: string): LLMProvider }

export interface ImageToTextResult { text: string; description: string; labels: string[]; provider: string }
export interface ImageToTextProvider { readonly name: string; extract(img: LLMImage): Promise<ImageToTextResult> }
export interface ImageToTextFactory { forTenant(tenantId: string, provider: string): ImageToTextProvider }

export interface PaymentGateway {
  /** Verifica assinatura HMAC + janela anti-replay e devolve o evento normalizado. */
  verifyWebhook(rawBody: string, headers: Record<string, string | undefined>): { invoiceId: string; status: 'paid' | 'failed'; nonce: string };
}

export interface JobQueue { schedule(job: E.Job): void }
