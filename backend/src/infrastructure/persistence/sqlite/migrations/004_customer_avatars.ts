/**
 * 004: foto de perfil do WhatsApp. `wa_jid` guarda o id da conversa no WhatsApp (o "@lid" anônimo, quando houver):
 * é por ele que a foto vem. A imagem fica guardada aqui porque o link do WhatsApp expira em poucos dias.
 */
export const up = `
ALTER TABLE customers ADD COLUMN wa_jid TEXT;
ALTER TABLE customers ADD COLUMN avatar_at INTEGER;
ALTER TABLE customers ADD COLUMN avatar_checked_at INTEGER;
CREATE TABLE customer_avatars (customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE, tenant_id TEXT NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, updated_at INTEGER NOT NULL);
`;
