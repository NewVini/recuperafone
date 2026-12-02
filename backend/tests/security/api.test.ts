import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, type TestCtx } from '../helpers/testApp';
import { createHmac } from 'node:crypto';

let t: TestCtx;
before(async () => { t = await startTestApp({ seed: true }); });
after(async () => { await t.stop(); });

async function owner() { const c = t.client(); await c.login('larissa@lojaaurora.com.br', 'Recupera@2026'); return c; }
async function otherTenant() {
  const c = t.client();
  const r = await c.post('/api/v1/auth/register', { storeName: 'Loja B', ownerName: 'Beto B', email: `beto${Math.random().toString(36).slice(2, 8)}@b.com`, phone: '(11) 98888-0000', password: 'Senha@1234', acceptTerms: true });
  c.token = r.body.accessToken; return c;
}

test('headers de segurança em API e SPA', async () => {
  for (const p of ['/api/v1/me', '/']) {
    const r = await t.client().get(p);
    assert.match(r.headers.get('content-security-policy') ?? '', /default-src 'self'.*frame-ancestors 'none'/);
    assert.match(r.headers.get('strict-transport-security') ?? '', /max-age=\d+/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('referrer-policy'));
    assert.match(r.headers.get('permissions-policy') ?? '', /camera=\(\)/);
  }
});

test('IDOR: loja B não lê nem altera dados da loja A', async () => {
  const b = await otherTenant();
  for (const p of ['/api/v1/conversations/c_carla', '/api/v1/customers/cus_carla', '/api/v1/customers/cus_carla/export']) assert.equal((await b.get(p)).status, 404, p);
  assert.equal((await b.post('/api/v1/conversations/c_carla/messages', { text: 'oi' })).status, 404);
  assert.equal((await b.post('/api/v1/conversations/c_juliana/mark-recovered', { amountCents: 100 })).status, 404);
  assert.equal((await b.patch('/api/v1/products/p_rp38pt', { priceCents: 1 })).status, 404);
  assert.equal((await b.post('/api/v1/products/p_rp38pt/adjust', { delta: -1 })).status, 404);
  assert.equal((await b.put('/api/v1/queues/q_vip', { name: 'hack' })).status, 404);
  assert.equal((await b.del('/api/v1/customers/cus_carla')).status, 404);
  const list = await b.get('/api/v1/conversations');
  assert.equal(list.body.items.length, 0);
  assert.equal((await b.get('/api/v1/customers?q=Carla')).body.items.length, 0);
  // dados da A intactos
  const a = await owner();
  assert.equal((await a.get('/api/v1/products')).body.items[0].priceCents, 34990);
});

test('RBAC por rota', async () => {
  const agent = t.client(); await agent.login('bia@lojaaurora.com.br', 'Equipe@2026');
  assert.equal((await agent.get('/api/v1/conversations')).status, 200);
  assert.equal((await agent.put('/api/v1/ai/profile', { tone: 'formal' })).status, 403);
  assert.equal((await agent.get('/api/v1/billing/subscription')).status, 403);
  assert.equal((await agent.del('/api/v1/customers/cus_ana')).status, 403);
  assert.equal((await agent.get('/api/v1/admin/overview')).status, 403);
  const o = await owner();
  assert.equal((await o.get('/api/v1/admin/tenants')).status, 403);
  const adm = t.client(); await adm.login('admin@recuperafone.com', 'Admin@2026');
  assert.equal((await adm.get('/api/v1/admin/overview')).status, 200);
  assert.equal((await adm.get('/api/v1/conversations')).status, 403);
  assert.equal((await t.client().get('/api/v1/conversations')).status, 401);
});

test('JWT adulterado ou com alg none é rejeitado', async () => {
  const o = await owner();
  const [h, b] = o.token!.split('.');
  const body = JSON.parse(Buffer.from(b, 'base64url').toString()); body.role = 'platform_admin'; body.tid = null;
  const forged = `${h}.${Buffer.from(JSON.stringify(body)).toString('base64url')}.${o.token!.split('.')[2]}`;
  assert.equal((await t.client().get('/api/v1/admin/overview', { authorization: `Bearer ${forged}` })).status, 401);
  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${b}.`;
  assert.equal((await t.client().get('/api/v1/me', { authorization: `Bearer ${none}` })).status, 401);
});

test('SQL injection em filtros não vaza nem quebra', async () => {
  const o = await owner();
  for (const q of ["' OR 1=1 --", "%' OR '1'='1", "x'); DROP TABLE customers; --", '%', '_']) {
    const r1 = await o.get(`/api/v1/customers?q=${encodeURIComponent(q)}`);
    assert.equal(r1.status, 200); assert.equal(r1.body.items.length, 0, q);
    const r2 = await o.get(`/api/v1/conversations?q=${encodeURIComponent(q)}&queue=${encodeURIComponent(q)}`);
    assert.equal(r2.status, 200); assert.equal(r2.body.items.length, 0);
    assert.equal((await o.get(`/api/v1/products?q=${encodeURIComponent(q)}`)).body.items.length, 0);
  }
  assert.ok((await o.get('/api/v1/customers')).body.items.length > 0, 'tabela intacta');
  assert.equal((await o.get(`/api/v1/customers/${encodeURIComponent("cus_carla' OR '1'='1")}`)).status, 404);
});

test('limite de corpo, content-type e campos desconhecidos', async () => {
  const o = await owner();
  const big = 'x'.repeat(1024 * 1024 + 10);
  assert.equal((await o.post('/api/v1/conversations/c_carla/messages', JSON.stringify({ text: big }))).status, 413);
  assert.equal((await o.req('POST', '/api/v1/quick-replies', 'shortcut=/a&text=b', { 'content-type': 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await o.post('/api/v1/quick-replies', { shortcut: '/a', text: 'b', isAdmin: true })).status, 400);
  assert.equal((await o.post('/api/v1/quick-replies', '{"__proto__":{"x":1},"shortcut":"/a","text":"b"}')).status, 400);
  assert.equal((await o.post('/api/v1/quick-replies', '{bad json')).status, 400);
  // CSV de até 10 MB é aceito na importação
  const csv = 'nome,sku,preco,estoque\n' + 'Produto,SKU-1,10,1\n'.repeat(10);
  const r = await o.req('POST', '/api/v1/inventory/import?dryRun=1', csv, { 'content-type': 'text/csv' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test('CORS: origem fora da allowlist não recebe cabeçalhos e não pode mutar', async () => {
  const o = await owner();
  const r = await o.req('POST', '/api/v1/quick-replies', { shortcut: '/cors', text: 'x' }, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});

test('rate limit no login e bloqueio após 5 falhas', async () => {
  const c = t.client();
  for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/v1/auth/login', { email: 'tiago@lojaaurora.com.br', password: 'errada' })).status, 401);
  const locked = await c.post('/api/v1/auth/login', { email: 'tiago@lojaaurora.com.br', password: 'Equipe@2026' });
  assert.equal(locked.status, 423, 'conta bloqueada mesmo com a senha certa');
  let got429 = false;
  for (let i = 0; i < 12; i++) if ((await c.post('/api/v1/auth/login', { email: 'x@y.com', password: 'z' })).status === 429) got429 = true;
  assert.ok(got429, 'janela deslizante devolve 429');
  const audit = t.app.deps.repos.audit.list({ tenantId: 't_aurora', limit: 50 });
  assert.ok(audit.some((a) => a.action === 'auth.locked'));
});

test('refresh: rotação, CSRF double-submit e detecção de reuso', async () => {
  const c = t.client(); c.autoRefresh = false;
  await c.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const r0 = { refresh: c.cookies.rf_refresh, csrf: decodeURIComponent(c.cookies.rf_csrf) };
  assert.equal((await c.post('/api/v1/auth/refresh', {})).status, 403, 'sem header CSRF');
  assert.equal((await c.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': 'errado' })).status, 403);
  const ok = await c.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': r0.csrf });
  assert.equal(ok.status, 200); assert.ok(ok.body.accessToken);
  assert.notEqual(c.cookies.rf_refresh, r0.refresh, 'refresh rotacionado');
  // reusar o refresh antigo revoga a família inteira
  const thief = t.client(); thief.autoRefresh = false; thief.cookies = { rf_refresh: r0.refresh, rf_csrf: encodeURIComponent(r0.csrf) };
  assert.equal((await thief.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': r0.csrf })).status, 401);
  assert.equal((await c.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': decodeURIComponent(c.cookies.rf_csrf) })).status, 401, 'família revogada');
  // atributos do cookie
  const login = await t.client().post('/api/v1/auth/login', { email: 'larissa@lojaaurora.com.br', password: 'Recupera@2026' });
  const sc = login.headers.getSetCookie().find((x) => x.startsWith('rf_refresh='))!;
  assert.match(sc, /HttpOnly/); assert.match(sc, /Secure/); assert.match(sc, /SameSite=Strict/); assert.match(sc, /Path=\/api\/v1\/auth/);
});

test('OTP pelo WhatsApp: não revela se o número existe e expira tentativas', async () => {
  const c = t.client();
  assert.deepEqual((await c.post('/api/v1/auth/otp/whatsapp', { phone: '(85) 90000-0000' })).body, { sent: true });
  assert.deepEqual((await c.post('/api/v1/auth/otp/whatsapp', { phone: '(85) 98700-1122' })).body, { sent: true });
  const msg = t.fake.sent.filter((s) => s.number === '5585987001122').pop();
  const code = msg!.text!.match(/\d{6}/)![0];
  assert.equal((await c.post('/api/v1/auth/otp/whatsapp', { phone: '(85) 98700-1122', code: code === '000000' ? '111111' : '000000' })).status, 401);
  const ok = await c.post('/api/v1/auth/otp/whatsapp', { phone: '(85) 98700-1122', code });
  assert.equal(ok.status, 200); assert.equal(ok.body.user.email, 'larissa@lojaaurora.com.br');
  assert.equal((await c.post('/api/v1/auth/otp/whatsapp', { phone: '(85) 98700-1122', code })).status, 401, 'código de uso único');
});

test('webhook de pagamento: HMAC, anti-replay e idempotência', async () => {
  const body = { invoiceId: 'inv_001', status: 'paid' };
  const bad = t.signPayment(body);
  assert.equal((await t.client().req('POST', '/api/v1/webhooks/payments', bad.raw, { 'content-type': 'application/json', 'x-signature': bad.signature.replace(/v1=./, 'v1=0') })).status, 401);
  assert.equal((await t.client().req('POST', '/api/v1/webhooks/payments', bad.raw, { 'content-type': 'application/json' })).status, 401);
  const old = t.signPayment(body, -400);
  assert.equal((await t.client().req('POST', '/api/v1/webhooks/payments', old.raw, { 'content-type': 'application/json', 'x-signature': old.signature })).status, 409, 'fora da janela de 5 min');
  const good = t.signPayment(body);
  const r = await t.client().req('POST', '/api/v1/webhooks/payments', good.raw, { 'content-type': 'application/json', 'x-signature': good.signature });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(t.app.deps.repos.invoices.get('inv_001')!.status, 'paid');
  assert.equal((await t.client().req('POST', '/api/v1/webhooks/payments', good.raw, { 'content-type': 'application/json', 'x-signature': good.signature })).status, 409, 'replay');
});

test('webhook do WhatsApp: apikey errada, HMAC inválido e replay', async () => {
  const url = '/api/v1/webhooks/whatsapp/a0r0r4d3m0k3y000000000aa';
  const payload = { event: 'messages.upsert', instance: 'rf-t_aurora', apikey: 'chave-errada', data: { key: { remoteJid: '5585900001111@s.whatsapp.net', fromMe: false, id: 'X1' }, message: { conversation: 'oi' } } };
  assert.equal((await t.client().post(url, payload)).status, 401);
  assert.equal((await t.client().post('/api/v1/webhooks/whatsapp/chave-inexistente', { ...payload, apikey: 'evo-token-t_aurora' })).status, 404);
  const raw = JSON.stringify({ ...payload, apikey: undefined });
  const secret = createHmac('sha256', 'w'.repeat(40)).update('a0r0r4d3m0k3y000000000aa').digest('hex');
  const ts = Math.floor(t.clock.now() / 1000);
  const sig = `t=${ts},v1=${createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex')}`;
  assert.equal((await t.client().req('POST', url, raw, { 'content-type': 'application/json', 'x-signature': sig.replace(/.$/, '0') })).status, 401);
  assert.equal((await t.client().req('POST', url, raw, { 'content-type': 'application/json', 'x-signature': sig })).status, 200);
  assert.equal((await t.client().req('POST', url, raw, { 'content-type': 'application/json', 'x-signature': sig })).status, 409, 'replay bloqueado');
  // apikey correta da instância (como a Evolution API envia)
  assert.equal((await t.client().post(url, { ...payload, apikey: 'evo-token-t_aurora', data: { ...payload.data, key: { ...payload.data.key, id: 'X2' } } })).status, 200);
});

test('segredos em repouso: chave de IA cifrada e nunca retornada', async () => {
  const o = await owner();
  const r = await o.put('/api/v1/ai/providers', { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: 'AIzaSyFAKE-key-1234' });
  assert.equal(r.status, 200); assert.equal(r.body.apiKey, '****1234');
  assert.ok(!JSON.stringify((await o.get('/api/v1/ai/providers')).body).includes('AIzaSyFAKE'));
  const row: any = t.app.db.prepare('SELECT api_key_enc FROM ai_providers WHERE tenant_id = ?').get('t_aurora');
  assert.ok(row.api_key_enc.startsWith('v1.')); assert.ok(!row.api_key_enc.includes('AIzaSy'));
  const inst: any = t.app.db.prepare('SELECT token_enc FROM whatsapp_instances WHERE tenant_id = ?').get('t_aurora');
  assert.ok(!inst.token_enc.includes('evo-token'));
  await o.put('/api/v1/ai/providers', { provider: 'env', apiKey: null });
});

test('qa-login não existe fora de NODE_ENV=test', async () => {
  const prod = await startTestApp({ env: { NODE_ENV: 'development' } });
  try { assert.equal((await prod.client().post('/api/v1/auth/qa-login', { role: 'owner' })).status, 404); }
  finally { await prod.stop(); }
  assert.equal((await t.client().post('/api/v1/auth/qa-login', { role: 'owner' })).status, 200);
});

test('produção não sobe sem segredos fortes', async () => {
  const { createApp } = await import('../../src/app');
  assert.throws(() => createApp({ NODE_ENV: 'production', DB_PATH: ':memory:' }), /Configuração insegura/);
});

test('auditoria e logs mascarados', async () => {
  const { maskString, maskValue } = await import('../../src/infrastructure/logging/logger');
  const s = maskString('cliente +55 85 98812-4471 email carla@gmail.com key AIzaSyABCDEFGHIJKLMNOP');
  assert.ok(!s.includes('98812-4471') && !s.includes('carla@gmail.com') && !s.includes('AIzaSyABCDEFGHIJ'));
  assert.deepEqual(maskValue({ password: 'x', apiKey: 'y', nested: { token: 'z' } }), { password: '[REDACTED]', apiKey: '[REDACTED]', nested: { token: '[REDACTED]' } });
  const o = await owner();
  await o.post('/api/v1/conversations/c_juliana/assume');
  assert.ok(t.app.deps.repos.audit.list({ tenantId: 't_aurora', limit: 20 }).some((a) => a.action === 'conversation.assume'));
});
