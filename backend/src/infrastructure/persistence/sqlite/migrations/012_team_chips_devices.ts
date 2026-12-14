/**
 * 012: equipe com permissões, vários chips por loja e computadores da loja.
 * - users.perms_json: filas e chips que a pessoa atende ({} = todos) e se vê as conversas de todo mundo.
 * - queues.handoff: quando a fila passa a conversa para uma pessoa, distribui sozinha ('auto') ou espera alguém puxar ('pull').
 * - conversations.instance_id: por qual chip o cliente falou por último (a resposta sai pelo mesmo).
 * - devices: computadores com o programa do Windows ligados à loja (token só como hash).
 * - whatsapp_instances: deixa de ser uma por loja (a tabela é recriada sem o UNIQUE em tenant_id) e ganha nome, ordem,
 *   computador onde roda (device_id), mudança pendente (move_to) e a sessão em trânsito entre computadores (cifrada).
 */
export const up = `
ALTER TABLE users ADD COLUMN perms_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE queues ADD COLUMN handoff TEXT NOT NULL DEFAULT 'auto';
ALTER TABLE conversations ADD COLUMN instance_id TEXT;
CREATE INDEX IF NOT EXISTS conv_assigned ON conversations(tenant_id, assigned_to);

CREATE TABLE devices (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'windows', version TEXT, ip TEXT, created_by TEXT, created_at INTEGER NOT NULL, last_seen_at INTEGER, revoked_at INTEGER
);
CREATE INDEX devices_tenant ON devices(tenant_id);

CREATE TABLE whatsapp_instances_v2 (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, instance_name TEXT NOT NULL UNIQUE, number TEXT, server TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('disconnected','qr_pending','connected')), token_enc TEXT, status_since INTEGER NOT NULL, msgs_today INTEGER NOT NULL DEFAULT 0, qr TEXT,
  uptime_permille INTEGER NOT NULL DEFAULT 1000, last_sync_at INTEGER, mode TEXT NOT NULL DEFAULT 'server', connector_hash TEXT, connector_seen_at INTEGER, connector_ip TEXT,
  connector_version TEXT, label TEXT, position INTEGER NOT NULL DEFAULT 0, device_id TEXT, move_to TEXT, handoff_enc TEXT, created_at INTEGER
);
INSERT INTO whatsapp_instances_v2 (id,tenant_id,instance_name,number,server,status,token_enc,status_since,msgs_today,qr,uptime_permille,last_sync_at,mode,connector_hash,connector_seen_at,connector_ip,connector_version,label,position,created_at)
  SELECT id,tenant_id,instance_name,number,server,status,token_enc,status_since,msgs_today,qr,uptime_permille,last_sync_at,mode,connector_hash,connector_seen_at,connector_ip,connector_version,'Chip principal',0,status_since FROM whatsapp_instances;
DROP TABLE whatsapp_instances;
ALTER TABLE whatsapp_instances_v2 RENAME TO whatsapp_instances;
CREATE INDEX wa_tenant ON whatsapp_instances(tenant_id, position);
CREATE UNIQUE INDEX idx_wa_connector_hash ON whatsapp_instances(connector_hash) WHERE connector_hash IS NOT NULL;
CREATE INDEX wa_device ON whatsapp_instances(device_id) WHERE device_id IS NOT NULL;

UPDATE conversations SET instance_id = (SELECT w.id FROM whatsapp_instances w WHERE w.tenant_id = conversations.tenant_id ORDER BY w.position LIMIT 1);
`;
