export const up = `
CREATE TABLE tenants (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL DEFAULT '', cnpj TEXT, tenant_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, last_activity_at INTEGER NOT NULL,
  settings_json TEXT NOT NULL, onboarding_json TEXT NOT NULL, admin_note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE users (
  id TEXT PRIMARY KEY, tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  phone TEXT, role TEXT NOT NULL CHECK (role IN ('owner','agent','platform_admin')), password_hash TEXT NOT NULL,
  prefs_json TEXT NOT NULL, failed_logins INTEGER NOT NULL DEFAULT 0, locked_until INTEGER, created_at INTEGER NOT NULL, title TEXT,
  last_seen_at INTEGER, month_conversations INTEGER NOT NULL DEFAULT 0, month_sales INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX users_tenant ON users(tenant_id);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, csrf_hash TEXT NOT NULL,
  family TEXT NOT NULL, expires_at INTEGER NOT NULL, revoked_at INTEGER, replaced_by TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE otp_codes (id TEXT PRIMARY KEY, phone TEXT NOT NULL, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX otp_phone ON otp_codes(phone, created_at);
CREATE TABLE plans (id TEXT PRIMARY KEY, name TEXT NOT NULL, lead_cap INTEGER, price_cents INTEGER, extra_cents INTEGER NOT NULL, position INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '');
CREATE TABLE subscriptions (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, plan_id TEXT NOT NULL REFERENCES plans(id), overage_policy TEXT NOT NULL CHECK (overage_policy IN ('charge_extra','pause_ai')),
  period_start INTEGER NOT NULL, period_end INTEGER NOT NULL, status TEXT NOT NULL, payment_method TEXT NOT NULL DEFAULT 'Cartão', card_last4 TEXT
);
CREATE TABLE invoices (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, period TEXT NOT NULL, plan_label TEXT NOT NULL, leads INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL, method TEXT NOT NULL, due_date INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('paid','pending','overdue')), paid_at INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX invoices_tenant ON invoices(tenant_id, period);
CREATE TABLE whatsapp_instances (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE, instance_name TEXT NOT NULL UNIQUE, number TEXT, server TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('disconnected','qr_pending','connected')), token_enc TEXT, status_since INTEGER NOT NULL, msgs_today INTEGER NOT NULL DEFAULT 0, qr TEXT, uptime_permille INTEGER NOT NULL DEFAULT 1000
);
CREATE TABLE customers (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, phone TEXT NOT NULL, name TEXT NOT NULL, email TEXT, city TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]', ai_summary TEXT, total_spent_cents INTEGER NOT NULL DEFAULT 0, orders_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at INTEGER NOT NULL, last_interaction_at INTEGER NOT NULL, last_topic TEXT, segment TEXT NOT NULL DEFAULT 'sem', queue_key TEXT, preferences TEXT, seq INTEGER NOT NULL, ai_suggestion TEXT, source TEXT, ai_summary_short TEXT,
  UNIQUE (tenant_id, phone)
);
CREATE INDEX customers_tenant ON customers(tenant_id, seq);
CREATE TABLE customer_notes (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, author_id TEXT, author_name TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE queue_journey (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, queue_key TEXT NOT NULL, label TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE TABLE conversations (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  queue_key TEXT, assigned_to TEXT NOT NULL DEFAULT 'ai', recovery_status TEXT NOT NULL DEFAULT 'none' CHECK (recovery_status IN ('none','in_recovery','recovered')),
  ever_in_recovery INTEGER NOT NULL DEFAULT 0, unread INTEGER NOT NULL DEFAULT 0, last_message_at INTEGER NOT NULL, last_inbound_at INTEGER, last_inbound_text TEXT,
  closed_at INTEGER, product_id TEXT, created_at INTEGER NOT NULL, status_note TEXT, list_order INTEGER NOT NULL DEFAULT 0,
  topic TEXT, outcome TEXT, queue_entered_at INTEGER, recovery_started_at INTEGER
);
CREATE INDEX conv_tenant ON conversations(tenant_id, closed_at, list_order);
CREATE TABLE messages (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('in','out_ai','out_agent','system')), kind TEXT NOT NULL, text TEXT NOT NULL, meta_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL, external_id TEXT, author_id TEXT
);
CREATE INDEX msg_conv ON messages(conversation_id, created_at);
CREATE UNIQUE INDEX msg_ext ON messages(tenant_id, external_id) WHERE external_id IS NOT NULL;
CREATE TABLE sales (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, customer_id TEXT NOT NULL, conversation_id TEXT, amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  items_json TEXT NOT NULL, origin TEXT NOT NULL CHECK (origin IN ('ai','agent')), recovered INTEGER NOT NULL, from_queue TEXT, recovery_ms INTEGER, agent_name TEXT, created_at INTEGER NOT NULL, payment_method TEXT
);
CREATE INDEX sales_tenant ON sales(tenant_id, created_at);
CREATE TABLE products (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, name TEXT NOT NULL, sku TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0), stock_max INTEGER NOT NULL DEFAULT 20, sold_30d INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0, UNIQUE (tenant_id, sku)
);
CREATE TABLE stock_movements (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, delta INTEGER NOT NULL, reason TEXT NOT NULL, ref TEXT, balance_after INTEGER NOT NULL CHECK (balance_after >= 0), created_at INTEGER NOT NULL, user_id TEXT);
CREATE INDEX mov_tenant ON stock_movements(tenant_id, created_at);
CREATE TABLE queues (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, key TEXT NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL, summary TEXT NOT NULL,
  position INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, marks_recovery INTEGER NOT NULL DEFAULT 0, conditions_json TEXT NOT NULL, steps_json TEXT NOT NULL, UNIQUE (tenant_id, key)
);
CREATE TABLE jobs (
  id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, type TEXT NOT NULL, run_at INTEGER NOT NULL, payload_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, conversation_id TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX jobs_due ON jobs(status, run_at);
CREATE TABLE ai_profiles (tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, profile_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE ai_providers (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE, provider TEXT NOT NULL, model TEXT NOT NULL, api_key_enc TEXT, key_last4 TEXT,
  temperature REAL NOT NULL DEFAULT 0.4, base_url TEXT, vision_provider TEXT, vision_key_enc TEXT, vision_key_last4 TEXT
);
CREATE TABLE quick_replies (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, shortcut TEXT NOT NULL, text TEXT NOT NULL);
CREATE TABLE invites (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE, email TEXT NOT NULL, role TEXT NOT NULL, created_at INTEGER NOT NULL, accepted_at INTEGER);
CREATE TABLE daily_stats (
  tenant_id TEXT NOT NULL, day TEXT NOT NULL, messages INTEGER NOT NULL DEFAULT 0, conversations INTEGER NOT NULL DEFAULT 0, engaged INTEGER NOT NULL DEFAULT 0,
  recovery_entered INTEGER NOT NULL DEFAULT 0, sales INTEGER NOT NULL DEFAULT 0, revenue_cents INTEGER NOT NULL DEFAULT 0, ai_answered INTEGER NOT NULL DEFAULT 0,
  first_response_ms_total INTEGER NOT NULL DEFAULT 0, first_responses INTEGER NOT NULL DEFAULT 0, handoffs INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, day)
);
CREATE TABLE lead_counts (tenant_id TEXT NOT NULL, month TEXT NOT NULL, phone_hash TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (tenant_id, month, phone_hash));
CREATE TABLE platform_metrics (month TEXT PRIMARY KEY, data_json TEXT NOT NULL);
CREATE TABLE audit_log (id TEXT PRIMARY KEY, tenant_id TEXT, user_id TEXT, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, meta_json TEXT NOT NULL DEFAULT '{}', ip TEXT, created_at INTEGER NOT NULL);
CREATE INDEX audit_tenant ON audit_log(tenant_id, created_at);
CREATE TABLE webhook_nonces (source TEXT NOT NULL, nonce TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (source, nonce));
`;
