/**
 * 015: agenda de reuniões — regras da loja (duração, dias, horários), agendas ligadas (Google Agenda, Calendly; os
 * segredos ficam cifrados dentro do JSON) e as reuniões marcadas pela IA ou pela equipe (também ocupam a agenda).
 */
export const up = `
CREATE TABLE agenda (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  rules_json TEXT NOT NULL,
  google_json TEXT NOT NULL DEFAULT '{}',
  calendly_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  conversation_id TEXT,
  customer_id TEXT,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked',
  source TEXT NOT NULL DEFAULT 'ai',
  provider TEXT NOT NULL DEFAULT 'local',
  external_id TEXT,
  link TEXT,
  title TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  canceled_at INTEGER
);
CREATE INDEX appointments_time ON appointments(tenant_id, status, start_at);
CREATE INDEX appointments_conv ON appointments(tenant_id, conversation_id);
`;
