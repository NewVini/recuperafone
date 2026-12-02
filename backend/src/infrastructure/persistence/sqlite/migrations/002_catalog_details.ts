/**
 * 002: modelo do produto (agrupa variações), rótulos e resumo por conversa, filas padrão e descrição longa,
 * última sincronização do chip, validade do cartão e rascunho de importação de estoque (onboarding).
 */
export const up = `
ALTER TABLE products ADD COLUMN model TEXT;
ALTER TABLE conversations ADD COLUMN topic_short TEXT;
ALTER TABLE conversations ADD COLUMN topic_long TEXT;
ALTER TABLE conversations ADD COLUMN ai_summary TEXT;
ALTER TABLE queues ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0;
ALTER TABLE queues ADD COLUMN detail TEXT;
ALTER TABLE whatsapp_instances ADD COLUMN last_sync_at INTEGER;
ALTER TABLE subscriptions ADD COLUMN card_exp TEXT;
CREATE TABLE inventory_drafts (tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, file_name TEXT NOT NULL, csv_text TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX products_model ON products(tenant_id, model);
CREATE INDEX journey_tenant ON queue_journey(tenant_id, queue_key, at);
`;
