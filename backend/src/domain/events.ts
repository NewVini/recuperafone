/** Eventos de domínio publicados no EventBus (padrão Observer). */
export type DomainEvent =
  | { type: 'MessageReceived'; tenantId: string; conversationId: string; customerId: string; messageId: string; at: number }
  | { type: 'MessageSent'; tenantId: string; conversationId: string; messageId: string; by: 'ai' | 'agent' | 'system'; at: number }
  | { type: 'ConversationStatusChanged'; tenantId: string; conversationId: string; from: string; to: string; at: number }
  | { type: 'ConversationAssigned'; tenantId: string; conversationId: string; assignedTo: string; at: number;
      /** quem fez a atribuição (não recebe aviso da própria ação) */
      by?: string | null }
  | { type: 'SaleRecovered'; tenantId: string; conversationId: string; saleId: string; amountCents: number; at: number }
  | { type: 'SaleRegistered'; tenantId: string; saleId: string; recovered: boolean; amountCents: number; at: number }
  | { type: 'LeadCounted'; tenantId: string; phoneHash: string; month: string; usedAfter: number; overCap: boolean; at: number }
  | { type: 'StockChanged'; tenantId: string; productId: string; stock: number; at: number }
  | { type: 'InstanceStatusChanged'; tenantId: string; status: string; at: number; instanceId?: string }
  | { type: 'QrUpdated'; tenantId: string; at: number }
  | { type: 'HumanHandoffRequested'; tenantId: string; conversationId: string; reason: string; at: number }
  | { type: 'ConversationsSynced'; tenantId: string; conversations: number; messages: number; at: number }
  | { type: 'CustomerAvatarUpdated'; tenantId: string; customerId: string; at: number }
  /** assinatura/fatura da loja mudou (pagamento, renovação, cancelamento, cobrança Pix gerada) */
  | { type: 'BillingUpdated'; tenantId: string; reason: string; at: number }
  /** disparo mudou (começou, mandou mais uma, pausou, terminou) */
  | { type: 'CampaignUpdated'; tenantId: string; campaignId: string; status: string; at: number }
  /** só para a pessoa (`userId`): toca o som, mostra o aviso do Windows e atualiza o sininho */
  | { type: 'NotificationCreated'; tenantId: string; userId: string; notificationId: string; kind: string; title: string; body: string; link: string; conversationId: string | null; at: number };

export type DomainEventType = DomainEvent['type'];

/** Eventos brutos do WhatsApp, normalizados pelo gateway (parseWebhook). */
export type WhatsAppEvent =
  | { kind: 'message'; instance: string; externalId: string; from: string; pushName?: string; text?: string; image?: { base64?: string; url?: string; mimeType: string; caption?: string };
      /** áudio (mensagem de voz ou arquivo de áudio): o servidor transcreve para a IA entender */
      audio?: { base64?: string; mimeType: string; seconds?: number; ptt?: boolean };
      /** figurinha (webp): mostrada como imagem na conversa */
      sticker?: { mimeType: string; base64?: string; animated?: boolean };
      /** vídeo: guardado só quando pedirem para ver (pode ser grande) */
      video?: { mimeType: string; seconds?: number; caption?: string };
      /** cartão de contato (vCard) que o cliente compartilhou: nome e telefones */
      contacts?: { name: string; phones: string[] }[];
      fromMe: boolean; at: number; remoteJid?: string;
      /** só espelhar no painel (sem IA, lead, fila nem tique azul): contato fora da lista de teste */
      mirrorOnly?: boolean }
  /** alguém apagou uma mensagem para todos */
  | { kind: 'revoke'; instance: string; externalId: string; fromMe: boolean; from?: string }
  | { kind: 'connection'; instance: string; state: 'open' | 'close' | 'connecting'; number?: string }
  | { kind: 'qr'; instance: string; qr: string };

/** Histórico que o WhatsApp entregou ao chip, normalizado pelo gateway (para espelhar as conversas no painel). */
export interface WhatsAppHistoryMessage {
  externalId: string;
  /** conversa no WhatsApp (pode ser um "@lid" anônimo) */
  chat: string;
  /** telefone do contato como "<dígitos>@s.whatsapp.net"; null quando o WhatsApp não revelou o número */
  from: string | null;
  fromMe: boolean; at: number; text: string; kind: 'text' | 'image'; pushName?: string;
}
export interface WhatsAppHistory { messages: WhatsAppHistoryMessage[]; unread: { chat: string; from: string | null; count: number }[] }
