/**
 * 008: WhatsApp no navegador da loja (extensão "Recuperafone Conector"). `mode` diz onde a sessão roda: no servidor
 * (Evolution) ou no navegador. O token da extensão fica só como hash; IP e versão do último contato são exibidos ao dono.
 */
export const up = `
ALTER TABLE whatsapp_instances ADD COLUMN mode TEXT NOT NULL DEFAULT 'server';
ALTER TABLE whatsapp_instances ADD COLUMN connector_hash TEXT;
ALTER TABLE whatsapp_instances ADD COLUMN connector_seen_at INTEGER;
ALTER TABLE whatsapp_instances ADD COLUMN connector_ip TEXT;
ALTER TABLE whatsapp_instances ADD COLUMN connector_version TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wa_connector_hash ON whatsapp_instances(connector_hash) WHERE connector_hash IS NOT NULL;
`;
