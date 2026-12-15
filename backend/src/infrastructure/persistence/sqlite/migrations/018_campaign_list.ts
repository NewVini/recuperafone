/**
 * 018: disparo com lista CSV e linha do tempo.
 * - campaign_list: contatos que a dona enviou numa lista (telefone e nome) para um disparo.
 * - campaign_events: o que aconteceu com o disparo (lista enviada, começou, pausou, retomou, mudou, cancelou, terminou).
 * - campaign_targets.source: de onde veio o contato ('base' = clientes que já conversaram, 'list' = lista enviada).
 */
export const up = `
CREATE TABLE campaign_list (
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  phone TEXT NOT NULL,
  name TEXT,
  line INTEGER NOT NULL,
  PRIMARY KEY (campaign_id, phone)
);
CREATE TABLE campaign_events (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  actor TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX campaign_events_campaign ON campaign_events(campaign_id, at);
ALTER TABLE campaign_targets ADD COLUMN source TEXT NOT NULL DEFAULT 'base';
`;
