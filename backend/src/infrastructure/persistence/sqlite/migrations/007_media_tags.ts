/**
 * 007: foto de produto (a IA envia quando o cliente pede), biblioteca de áudios por categoria (a IA e o fluxo sorteiam
 * um da categoria, ex.: "vou conferir no estoque") e etiquetas de conversa com nome e cor.
 */
export const up = `
CREATE TABLE product_images (product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE, tenant_id TEXT NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE audio_clips (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, category TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, data BLOB NOT NULL, duration_ms INTEGER NOT NULL DEFAULT 0, transcript TEXT, created_at INTEGER NOT NULL);
CREATE INDEX audio_tenant ON audio_clips(tenant_id, category);
CREATE TABLE tags (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL, color TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX tags_name ON tags(tenant_id, name COLLATE NOCASE);
CREATE TABLE conversation_tags (conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE, tenant_id TEXT NOT NULL, PRIMARY KEY (conversation_id, tag_id));
CREATE INDEX conv_tags_tenant ON conversation_tags(tenant_id, tag_id);
`;
