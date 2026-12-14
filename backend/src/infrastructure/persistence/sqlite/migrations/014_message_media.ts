/**
 * 014: áudio e foto que o cliente mandou, guardados para ouvir/ver no painel (a transcrição e a descrição ficam na
 * própria mensagem). Arquivos antigos saem sozinhos depois de um tempo; o texto da mensagem fica.
 */
export const up = `
CREATE TABLE message_media (
  message_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX message_media_age ON message_media(created_at);
`;
