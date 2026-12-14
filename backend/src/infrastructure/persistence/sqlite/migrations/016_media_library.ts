/**
 * 016: galeria de mídia da loja (vídeos, fotos e documentos com descrição: a IA escolhe pela descrição e as etapas das
 * filas enviam a mídia escolhida), a logo da loja (topo do painel), anotações internas da equipe em cada conversa,
 * notificações por pessoa (conversa atribuída, mensagem nova) e quando o resumo da IA de cada conversa foi feito.
 */
export const up = `
CREATE TABLE media_library (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  data BLOB NOT NULL,
  ai_enabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX media_library_tenant ON media_library(tenant_id, created_at);
CREATE TABLE conversation_notes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL,
  author_id TEXT,
  author_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX conversation_notes_conv ON conversation_notes(tenant_id, conversation_id, created_at);
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT NOT NULL,
  conversation_id TEXT,
  count INTEGER NOT NULL DEFAULT 1,
  read_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX notifications_user ON notifications(user_id, updated_at);
CREATE INDEX notifications_conv ON notifications(user_id, conversation_id, read_at);
ALTER TABLE conversations ADD COLUMN summary_at INTEGER;
CREATE TABLE tenant_logos (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  updated_at INTEGER NOT NULL
);
`;
