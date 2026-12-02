/**
 * 010: centro de segurança. Eventos de segurança (login, bloqueios, CAPTCHA, varreduras), regras do firewall da
 * aplicação (bloquear/permitir IP ou faixa, manuais ou automáticas com validade), verificação em 2 etapas (TOTP) e
 * dados de sessão para o painel (IP, navegador, último uso). Conta de usuário pode ser desativada pelo admin.
 */
export const up = `
CREATE TABLE security_events (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, type TEXT NOT NULL, severity TEXT NOT NULL,
  ip TEXT, user_id TEXT, email TEXT, path TEXT, detail_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX security_events_at ON security_events(at);
CREATE INDEX security_events_ip ON security_events(ip, at);
CREATE INDEX security_events_type ON security_events(type, at);

CREATE TABLE ip_rules (
  id TEXT PRIMARY KEY, cidr TEXT NOT NULL, action TEXT NOT NULL CHECK (action IN ('block','allow')),
  scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all','admin')), reason TEXT, source TEXT NOT NULL DEFAULT 'manual',
  created_by TEXT, created_at INTEGER NOT NULL, expires_at INTEGER, hits INTEGER NOT NULL DEFAULT 0, last_hit_at INTEGER
);
CREATE INDEX ip_rules_cidr ON ip_rules(cidr);

CREATE TABLE user_mfa (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, secret_enc TEXT NOT NULL, enabled_at INTEGER,
  recovery_json TEXT NOT NULL DEFAULT '[]', last_step INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);

ALTER TABLE users ADD COLUMN disabled_at INTEGER;
ALTER TABLE sessions ADD COLUMN ip TEXT;
ALTER TABLE sessions ADD COLUMN user_agent TEXT;
ALTER TABLE sessions ADD COLUMN mfa INTEGER NOT NULL DEFAULT 0;
`;
