/**
 * 013: disparos.
 * - campaigns: a mensagem (versões), o público, o ritmo (limite por dia, janela, intervalo) e a situação do envio.
 * - campaign_targets: quem recebe (foto do público no momento em que o disparo começou), em ordem sorteada.
 * - customers.opt_out_at: o cliente pediu para não receber disparos (respondeu SAIR) ou a loja tirou da lista.
 */
export const up = `
ALTER TABLE customers ADD COLUMN opt_out_at INTEGER;

CREATE TABLE campaigns (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','running','paused','done','canceled')),
  messages_json TEXT NOT NULL, opt_out_hint INTEGER NOT NULL DEFAULT 1, audience_json TEXT NOT NULL, pace_json TEXT NOT NULL,
  created_by TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, started_at INTEGER, finished_at INTEGER,
  next_at INTEGER, sent_since_break INTEGER NOT NULL DEFAULT 0, break_every INTEGER NOT NULL DEFAULT 10, wait_reason TEXT
);
CREATE INDEX campaigns_tenant ON campaigns(tenant_id, created_at);
CREATE INDEX campaigns_running ON campaigns(status) WHERE status = 'running';

CREATE TABLE campaign_targets (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE, tenant_id TEXT NOT NULL, customer_id TEXT NOT NULL,
  conversation_id TEXT, instance_id TEXT, position INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','sent','failed','skipped')),
  sent_at INTEGER, message_id TEXT, variant INTEGER, reason TEXT,
  PRIMARY KEY (campaign_id, customer_id)
);
CREATE INDEX campaign_targets_next ON campaign_targets(campaign_id, status, position);
CREATE INDEX campaign_targets_sent ON campaign_targets(tenant_id, customer_id, sent_at);
CREATE INDEX campaign_targets_chip ON campaign_targets(instance_id, sent_at);
`;
