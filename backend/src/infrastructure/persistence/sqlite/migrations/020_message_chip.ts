/**
 * 020: chip de cada mensagem.
 * - messages.instance_id: o chip por onde a mensagem entrou (receptiva) ou saiu (resposta). Com vários chips no
 *   mesmo tenant, a loja precisa enxergar na bolha "veio pelo chip X" sem splitar a conversa; a conversa continua
 *   única por cliente, mas o painel ganha marcação por mensagem.
 * - preenche o histórico com o chip atual da conversa (`conversations.instance_id`) como aproximação razoável para
 *   mensagens antigas (o painel só mostra a legenda quando a loja tem mais de 1 chip ativo).
 */
export const up = `
ALTER TABLE messages ADD COLUMN instance_id TEXT;
UPDATE messages SET instance_id = (SELECT c.instance_id FROM conversations c WHERE c.id = messages.conversation_id) WHERE instance_id IS NULL;
CREATE INDEX IF NOT EXISTS messages_instance ON messages(instance_id) WHERE instance_id IS NOT NULL;
`;
