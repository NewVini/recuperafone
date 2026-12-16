import type { CampaignStatus, CampaignAudience, CampaignPace } from './campaign';
import type { RecoveryStatus } from './recovery';
import type { OveragePolicy } from './leadMeter';
import type { QueueCondition, QueueStep } from './queueRules';

/** Entidades (estado persistido). Regras de negócio ficam nos módulos de domínio puros. */
export type Role = 'owner' | 'agent' | 'platform_admin';

export interface Tenant {
  id: string; name: string; city: string; cnpj: string | null; tenantKey: string;
  status: 'active' | 'suspended'; createdAt: number; lastActivityAt: number;
  settings: TenantSettings; onboarding: OnboardingState; adminNote: string;
}
export interface TenantSettings {
  hours: { weekdays: string; saturday: string; outOfHours: 'normal' | 'agenda' | 'silencio' };
  notifications: Record<string, boolean>;
  recovery: { firstFollowupHours: number; maxAttempts: number; couponOnSecond: boolean; humanAfterThird: boolean };
}
export interface OnboardingState { step: 'plano' | 'chip' | 'ia' | 'estoque' | 'pronto' | 'done'; estimatedLeads: number; planId: string | null; completed: boolean }

export interface User {
  id: string; tenantId: string | null; name: string; email: string; phone: string | null; role: Role;
  passwordHash: string; prefs: { theme: 'escuro' | 'claro'; notifications: Record<string, boolean> };
  failedLogins: number; lockedUntil: number | null; createdAt: number; title: string | null;
  lastSeenAt?: number | null; monthConversations?: number; monthSales?: number;
  /** o que a pessoa atende (só vale para atendentes; a dona vê tudo) */
  perms?: UserPerms;
  /** conta desativada pela dona (não entra mais) */
  disabledAt?: number | null;
}
/** Filas e chips que a pessoa atende (null = todos) e se ela vê também as conversas assumidas por outras pessoas. */
export interface UserPerms { queues: string[] | null; chips: string[] | null; seeAll: boolean }

export interface Subscription { tenantId: string; planId: string; overagePolicy: OveragePolicy; periodStart: number; periodEnd: number; status: 'trialing' | 'active' | 'past_due' | 'canceled'; paymentMethod: string; cardLast4: string | null; cardExp?: string | null }
export interface Invoice { id: string; tenantId: string; period: string; planLabel: string; leads: number; amountCents: number; method: string; dueDate: number; status: 'paid' | 'pending' | 'overdue'; paidAt: number | null; createdAt: number }

export type InstanceStatus = 'disconnected' | 'qr_pending' | 'connected';
export type WhatsAppMode = 'server' | 'browser';
export interface WhatsAppInstance { id: string; tenantId: string; instanceName: string; number: string | null; server: string; status: InstanceStatus; tokenEnc: string | null; statusSince: number; msgsToday: number; qr: string | null; uptimePermille: number; lastSyncAt?: number | null;
  /** onde a sessão do WhatsApp roda: servidor (Evolution) ou navegador da loja (extensão) — gravado por setMode */
  mode?: WhatsAppMode; connectorHash?: string | null; connectorSeenAt?: number | null; connectorIp?: string | null; connectorVersion?: string | null;
  /** nome que a loja deu ao chip e a ordem na lista (o primeiro é o principal) */
  label?: string | null; position?: number;
  /** computador da loja onde o chip roda (modo navegador pelo programa do Windows) */
  deviceId?: string | null;
  /** mudança pedida e ainda não concluída: 'server' ou o id do computador que vai receber */
  moveTo?: string | null;
  /** sessão em trânsito entre dois computadores (cifrada); some quando o destino recebe */
  handoffEnc?: string | null;
  /** usuário dono do chip (email do login do programa do Windows): o chip aparece como padrão de envio dele e vira
   * filtro padrão de conversas (como no Zendesk, cada atendente responde pelo chip dele por padrão). */
  ownerUserId?: string | null;
  /** a IA responde mensagens receptivas (cliente escreveu primeiro e não há conversa aberta) por este chip */
  aiInbound?: boolean;
  /** a IA continua as conversas em andamento (follow-ups das filas e respostas automáticas) por este chip */
  aiOngoing?: boolean;
  createdAt?: number | null }
/** Computador da loja com o programa do Windows (pode rodar vários chips). */
export interface Device { id: string; tenantId: string; name: string; tokenHash: string; platform: string; version: string | null; ip: string | null; createdBy: string | null; createdAt: number; lastSeenAt: number | null; revokedAt: number | null }

export type CustomerSegment = 'rec' | 'comp' | 'emrec' | 'sem';
export interface Customer {
  id: string; tenantId: string; phone: string; name: string; email: string | null; city: string | null;
  tags: string[]; aiSummary: string | null; totalSpentCents: number; ordersCount: number;
  firstSeenAt: number; lastInteractionAt: number; lastTopic: string | null; segment: CustomerSegment;
  queueKey: string | null; preferences: string | null; seq: number; aiSuggestion: string | null; source: string | null; aiSummaryShort?: string | null;
  /** id da conversa no WhatsApp ("<id>@lid" quando o número é oculto): é por ele que a foto de perfil vem */
  waJid?: string | null;
  /** quando a foto de perfil foi guardada (null: sem foto) e quando foi consultada pela última vez */
  avatarAt?: number | null; avatarCheckedAt?: number | null;
  /** pediu para não receber disparos (respondeu SAIR) ou a loja tirou da lista */
  optOutAt?: number | null;
}

/** Disparo: mensagem para parte da base, no ritmo humano (regras em domain/campaign.ts). */
export interface Campaign {
  id: string; tenantId: string; name: string; status: CampaignStatus;
  /** versões da mensagem (cada contato recebe uma, sorteada) */
  messages: string[];
  /** junta o aviso "responda SAIR" no fim */
  optOutHint: boolean;
  audience: CampaignAudience; pace: CampaignPace;
  createdBy: string | null; createdAt: number; updatedAt: number; startedAt: number | null; finishedAt: number | null;
  /** quando pode mandar a próxima; o lote atual (para a pausa maior) */
  nextAt: number | null; sentSinceBreak: number; breakEvery: number;
  /** por que está esperando (fora do horário, limite do dia, chip desligado…) */
  waitReason: string | null;
}
export type CampaignTargetStatus = 'pending' | 'sent' | 'failed' | 'skipped';
export interface CampaignTarget {
  campaignId: string; tenantId: string; customerId: string; conversationId: string | null; instanceId: string | null; position: number;
  status: CampaignTargetStatus; sentAt: number | null; messageId: string | null; variant: number | null; reason: string | null;
  /** 'base' = cliente que já conversou com a loja; 'list' = veio da lista CSV enviada para o disparo */
  source?: 'base' | 'list';
}
export interface CustomerNote { id: string; tenantId: string; customerId: string; authorId: string | null; authorName: string; text: string; createdAt: number }

export type Direction = 'in' | 'out_ai' | 'out_agent' | 'system';
export interface Message {
  id: string; tenantId: string; conversationId: string; direction: Direction;
  kind: 'text' | 'image' | 'notice' | 'sale' | 'followup' | 'reaction' | 'audio' | 'video' | 'contact' | 'document' | 'sticker';
  text: string; meta: Record<string, unknown>; createdAt: number; externalId: string | null; authorId: string | null;
  /** chip (WhatsAppInstance.id) por onde a mensagem entrou ou saiu — usado pelo painel para marcar "via chip X" */
  instanceId?: string | null;
}
export interface Conversation {
  id: string; tenantId: string; customerId: string; queueKey: string | null; assignedTo: string; // 'ai' | userId
  recoveryStatus: RecoveryStatus; everInRecovery: boolean; unread: number;
  lastMessageAt: number; lastInboundAt: number | null; lastInboundText: string | null;
  closedAt: number | null; productId: string | null; createdAt: number; statusNote: string | null;
  topic: string | null; outcome: string | null; queueEnteredAt: number | null; recoveryStartedAt: number | null;
  /** rótulo curto (histórico no painel da conversa) e longo (ficha do cliente); resumo da IA desta conversa */
  topicShort?: string | null; topicLong?: string | null; aiSummary?: string | null;
  /** espelhada do WhatsApp (histórico/celular): fora das filas e follow-ups até o cliente escrever de novo */
  importedAt?: number | null;
  /** intenção detectada nas mensagens do cliente (ex.: comprar_celular) */
  intent?: string | null;
  /** chip pelo qual o cliente falou por último (a resposta sai por ele) */
  instanceId?: string | null;
}
export interface SaleItem { productId: string; name: string; qty: number; unitCents: number }
export interface Sale { id: string; tenantId: string; customerId: string; conversationId: string | null; amountCents: number; items: SaleItem[]; origin: 'ai' | 'agent'; recovered: boolean; fromQueue: string | null; recoveryMs: number | null; agentName: string | null; createdAt: number; paymentMethod: string | null }

export interface Product { id: string; tenantId: string; name: string; sku: string; priceCents: number; stock: number; stockMax: number; sold30d: number; active: boolean; createdAt: number; updatedAt: number; model?: string | null }
export interface StockMovement { id: string; tenantId: string; productId: string; delta: number; reason: string; ref: string | null; balanceAfter: number; createdAt: number; userId: string | null }

export interface Queue { id: string; tenantId: string; key: string; name: string; color: string; summary: string; position: number; active: boolean; marksRecovery: boolean; conditions: QueueCondition[]; steps: QueueStep[]; isDefault?: boolean; detail?: string | null;
  /** quando a fila chama uma pessoa: distribui sozinha para quem atende a fila ou deixa aguardando alguém puxar */
  handoff?: QueueHandoff }
export type QueueHandoff = 'auto' | 'pull';
export interface QueueJourneyEntry { id: string; tenantId: string; customerId: string; queueKey: string; label: string; detail: string; at: number }

export type JobType = 'queue_step' | 'evaluate_queues';
export interface Job { id: string; tenantId: string; type: JobType; runAt: number; payload: Record<string, unknown>; status: 'pending' | 'running' | 'done' | 'failed' | 'canceled'; attempts: number; lastError: string | null; conversationId: string | null; createdAt: number }

export interface AIProviderConfig { tenantId: string; provider: 'gemini' | 'openai_compatible' | 'mock' | 'env'; model: string; apiKeyEnc: string | null; keyLast4: string | null; temperature: number; baseUrl: string | null; visionProvider: string | null; visionKeyEnc: string | null; visionKeyLast4: string | null;
  /** ligado: a loja usa a própria chave (e o provedor/modelo que escolheu); desligado: a IA do sistema */
  useOwnKey?: boolean }

export interface DailyStats { tenantId: string; day: string; messages: number; conversations: number; engaged: number; recoveryEntered: number; sales: number; revenueCents: number; aiAnswered: number; firstResponseMsTotal: number; firstResponses: number; handoffs: number }

export interface QuickReply { id: string; tenantId: string; shortcut: string; text: string }
export interface Invite { id: string; tenantId: string; email: string; role: Role; createdAt: number; acceptedAt: number | null }
export interface AuditEntry { id: string; tenantId: string | null; userId: string | null; actor: string; action: string; target: string | null; meta: Record<string, unknown>; ip: string | null; createdAt: number }

/** Áudio pré-gravado da biblioteca da loja (o arquivo fica no repositório de mídia). */
export interface AudioClip { id: string; tenantId: string; category: string; name: string; mime: string; durationMs: number; transcript: string | null; createdAt: number }
/** Etiqueta de conversa criada pela loja (nome e cor). */
export interface Tag { id: string; tenantId: string; name: string; color: string; createdAt: number }
