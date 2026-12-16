/**
 * 019: chip vinculado ao usuário dono + toggles de IA por chip.
 * - whatsapp_instances.owner_user_id: email/usuário vinculado ao chip (ex.: admin Lucas = chip Lucas). A tela de
 *   conversa oferece esse chip como padrão para envio da pessoa logada; na área administrativa a dona pode escolher
 *   outro no momento do envio.
 * - whatsapp_instances.ai_inbound: a IA responde quando o cliente escreve pela primeira vez (mensagem receptiva).
 * - whatsapp_instances.ai_ongoing: a IA continua respondendo ao longo da conversa (follow-ups das filas e replies).
 */
export const up = `
ALTER TABLE whatsapp_instances ADD COLUMN owner_user_id TEXT;
ALTER TABLE whatsapp_instances ADD COLUMN ai_inbound INTEGER NOT NULL DEFAULT 1;
ALTER TABLE whatsapp_instances ADD COLUMN ai_ongoing INTEGER NOT NULL DEFAULT 1;
CREATE INDEX wa_owner ON whatsapp_instances(owner_user_id) WHERE owner_user_id IS NOT NULL;
`;
