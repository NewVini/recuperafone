import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startTestApp, FIXED_NOW } from '../helpers/testApp';
import { base32Decode, hotp } from '../../src/infrastructure/security/totp';

const ADMIN = ['admin@recuperafone.com', 'Admin@2026'] as const;
const from = (ip: string) => ({ 'x-forwarded-for': ip });
const solve = (c: any) => {
  for (let n = 0; n <= c.maxnumber; n++) if (createHash('sha256').update(c.salt + n).digest('hex') === c.challenge) {
    return Buffer.from(JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: n, salt: c.salt, signature: c.signature })).toString('base64');
  }
  throw new Error('sem solução');
};
const totpNow = (secret: string) => hotp(base32Decode(secret.replace(/\s/g, '')), Math.floor(new Date(FIXED_NOW).getTime() / 30_000));

test('firewall: varredura vira bloqueio automático, bloqueio manual por faixa, "permitir" vence e não bloqueia o próprio IP', async () => {
  const ctx = await startTestApp({ seed: true, env: { TRUST_PROXY: '1' } });
  try {
    const admin = ctx.client(); await admin.login(...ADMIN);
    const hit = (path: string, ip: string) => fetch(ctx.base + path, { headers: from(ip) }).then((r) => r.status);
    // robô procurando WordPress: 404 nas varreduras e, depois do limite, o IP inteiro bloqueado (até o site)
    for (const p of ['/wp-login.php', '/.env', '/phpmyadmin/', '/.git/config']) assert.equal(await hit(p, '203.0.113.9'), 404);
    assert.equal(await hit('/', '203.0.113.9'), 403, 'IP banido não abre nem o site');
    assert.equal(await hit('/', '203.0.113.10'), 200, 'outro IP segue normal');
    const ev = (await admin.get('/api/v1/admin/security/events?ip=203.0.113.9')).body.items.map((e: any) => e.type);
    assert.ok(ev.includes('scanner.probe') && ev.includes('firewall.ban'));
    // liberar o IP banido
    const rules = (await admin.get('/api/v1/admin/security/rules')).body.items;
    const ban = rules.find((r: any) => r.cidr === '203.0.113.9' && r.source === 'auto');
    assert.ok(ban && ban.expiresAt, 'banimento automático tem validade');
    assert.equal((await admin.del(`/api/v1/admin/security/rules/${ban.id}`)).status, 200);
    assert.equal(await hit('/', '203.0.113.9'), 200);
    // bloqueio manual da faixa e exceção para um IP
    assert.equal((await admin.post('/api/v1/admin/security/rules', { cidr: '198.51.100.0/24', action: 'block', reason: 'teste' })).status, 200);
    assert.equal(await hit('/', '198.51.100.77'), 403);
    assert.equal((await admin.post('/api/v1/admin/security/rules', { cidr: '198.51.100.77', action: 'allow' })).status, 200);
    assert.equal(await hit('/', '198.51.100.77'), 200, 'permitir vence o bloqueio da faixa');
    // não deixa bloquear o próprio IP nem faixa inválida
    assert.equal((await admin.post('/api/v1/admin/security/rules', { cidr: '127.0.0.1', action: 'block' })).status, 400);
    assert.equal((await admin.post('/api/v1/admin/security/rules', { cidr: '0.0.0.0/0', action: 'block' })).status, 400);
  } finally { await ctx.stop(); }
});

test('login: CAPTCHA depois de falhas (adaptativo), senhas erradas em série bloqueiam o IP', async () => {
  const ctx = await startTestApp({ seed: true, env: { TRUST_PROXY: '1' } });
  try {
    const admin = ctx.client(); await admin.login(...ADMIN);
    assert.equal((await admin.put('/api/v1/admin/security/settings', { captchaMode: 'adaptive', banFailedLogins: 4 })).status, 200);
    const c = ctx.client(); const ip = from('192.0.2.50');
    const tryLogin = (captcha?: string) => c.post('/api/v1/auth/login', { email: 'larissa@lojaaurora.com.br', password: 'errada-123', ...(captcha ? { captcha } : {}) }, ip);
    assert.equal((await tryLogin()).status, 401);
    assert.equal((await tryLogin()).status, 401);
    // terceira tentativa: agora precisa provar que não é robô
    const need = await tryLogin();
    assert.equal(need.status, 400); assert.equal(need.body.error.details.captcha, true);
    const ch = await c.get('/api/v1/auth/captcha?for=login', ip);
    assert.equal(ch.body.required, true);
    const sol = solve(ch.body.challenge);
    assert.equal((await tryLogin(sol)).status, 401, 'CAPTCHA certo, senha errada');
    assert.equal((await tryLogin(sol)).body.error.details?.captcha, true, 'a mesma solução não vale duas vezes');
    // quarta falha de senha → IP bloqueado
    const sol2 = solve((await c.get('/api/v1/auth/captcha?for=login', ip)).body.challenge);
    assert.equal((await tryLogin(sol2)).status, 401);
    assert.equal((await c.get('/api/v1/auth/captcha?for=login', ip)).status, 403, 'IP bloqueado pelo firewall');
    // cadastro exige CAPTCHA no modo adaptativo
    const reg = await ctx.client().post('/api/v1/auth/register', { storeName: 'Loja X', ownerName: 'Fulana', email: 'x@loja.com', phone: '+5511999990000', password: 'Senha@Forte2026', acceptTerms: true }, from('192.0.2.77'));
    assert.equal(reg.status, 400); assert.equal(reg.body.error.details.captcha, true);
    const overview = (await admin.get('/api/v1/admin/security/overview')).body;
    assert.ok(overview.counters.failedLogins >= 4 && overview.counters.bans >= 1);
    assert.ok(overview.score > 0 && overview.checks.length >= 8);
  } finally { await ctx.stop(); }
});

test('2FA: ativa com QR, login pede o código, código não vale duas vezes, recuperação de uso único, obrigatória para admins', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const admin = ctx.client(); await admin.login(...ADMIN);
    const setup = (await admin.post('/api/v1/me/mfa/setup')).body;
    assert.match(setup.qr, /^data:image\/svg\+xml;base64,/); assert.match(setup.otpauth, /^otpauth:\/\/totp\/Recuperafone:/);
    assert.equal((await admin.post('/api/v1/me/mfa/confirm', { code: '000000' })).status, 400);
    const conf = await admin.post('/api/v1/me/mfa/confirm', { code: totpNow(setup.secret) });
    assert.equal(conf.status, 200); assert.equal(conf.body.recoveryCodes.length, 10);
    // login agora pede o código (sem cookies de sessão)
    const c = ctx.client();
    const step1 = await c.post('/api/v1/auth/login', { email: ADMIN[0], password: ADMIN[1] });
    assert.equal(step1.status, 200); assert.equal(step1.body.mfaRequired, true); assert.equal(step1.body.accessToken, undefined);
    assert.equal((await c.post('/api/v1/auth/mfa', { mfaToken: step1.body.mfaToken, code: '123456' })).status, 401);
    // o código atual já foi usado na ativação: não vale de novo (proteção contra repetição)
    assert.equal((await c.post('/api/v1/auth/mfa', { mfaToken: step1.body.mfaToken, code: totpNow(setup.secret) })).status, 401);
    const rec = conf.body.recoveryCodes[0];
    const ok = await c.post('/api/v1/auth/mfa', { mfaToken: step1.body.mfaToken, code: rec });
    assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.ok(ok.body.accessToken);
    const again = await ctx.client().post('/api/v1/auth/login', { email: ADMIN[0], password: ADMIN[1] });
    assert.equal((await ctx.client().post('/api/v1/auth/mfa', { mfaToken: again.body.mfaToken, code: rec })).status, 401, 'código de recuperação é de uso único');
    // exigir 2FA de todos os administradores
    assert.equal((await admin.put('/api/v1/admin/security/settings', { requireAdminMfa: true })).status, 200);
    const novo = await admin.post('/api/v1/admin/security/admins', { name: 'Suporte', email: 'suporte@recuperafone.com' });
    assert.equal(novo.status, 200); assert.ok(novo.body.password.length >= 16);
    const s2 = ctx.client();
    const l2 = await s2.post('/api/v1/auth/login', { email: 'suporte@recuperafone.com', password: novo.body.password });
    assert.equal(l2.body.mfaSetupRequired, true); s2.token = l2.body.accessToken;
    const blocked = await s2.get('/api/v1/admin/security/overview');
    assert.equal(blocked.status, 403); assert.equal(blocked.body.error.details.mfaSetupRequired, true);
    assert.equal((await s2.get('/api/v1/me/mfa')).status, 200, 'consegue ativar a 2FA');
    // a 2FA não pode ser desligada enquanto for obrigatória
    assert.equal((await admin.post('/api/v1/me/mfa/disable', { code: conf.body.recoveryCodes[1] })).status, 403);
  } finally { await ctx.stop(); }
});

test('admins e sessões: desativar derruba as sessões, não desativa a si mesmo, sessões listadas com IP e navegador, reuso de token é crítico', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const admin = ctx.client(); await admin.login(...ADMIN);
    const me = (await admin.get('/api/v1/admin/security/admins')).body.items.find((a: any) => a.me);
    assert.equal((await admin.post(`/api/v1/admin/security/admins/${me.id}/disable`, { disabled: true })).status, 400);
    const novo = (await admin.post('/api/v1/admin/security/admins', { name: 'Ops', email: 'ops@recuperafone.com' })).body;
    const ops = ctx.client(); await ops.login('ops@recuperafone.com', novo.password);
    const sess = (await admin.get('/api/v1/admin/security/sessions')).body.items;
    assert.ok(sess.some((s: any) => s.email === 'ops@recuperafone.com' && s.ip));
    assert.equal((await admin.post(`/api/v1/admin/security/admins/${novo.id}/disable`, { disabled: true })).status, 200);
    assert.equal((await ops.get('/api/v1/admin/security/overview')).status, 401, 'conta desativada perde o acesso na hora');
    assert.equal((await ctx.client().post('/api/v1/auth/login', { email: 'ops@recuperafone.com', password: novo.password })).status, 401);
    const reset = await admin.post(`/api/v1/admin/security/admins/${novo.id}/reset`);
    assert.equal(reset.status, 200); assert.notEqual(reset.body.password, novo.password);
    // refresh token reutilizado (roubado) → família revogada + evento crítico
    const c = ctx.client(); await c.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const oldRefresh = c.cookies.rf_refresh; const csrf = decodeURIComponent(c.cookies.rf_csrf);
    assert.equal((await c.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': csrf })).status, 200);
    const thief = ctx.client(); thief.cookies = { rf_refresh: oldRefresh, rf_csrf: encodeURIComponent(csrf) };
    assert.equal((await thief.post('/api/v1/auth/refresh', {}, { 'x-csrf-token': csrf })).status, 401);
    const crit = (await admin.get('/api/v1/admin/security/events?type=session.reuse')).body.items;
    assert.equal(crit.length, 1); assert.equal(crit[0].severity, 'critical');
  } finally { await ctx.stop(); }
});

test('infraestrutura: visão geral do servidor e backup comprimido do banco', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rf-infra-'));
  const ctx = await startTestApp({ seed: true, env: { DB_PATH: join(dir, 'rf.db') } });
  try {
    const admin = ctx.client(); await admin.login(...ADMIN);
    const o = (await admin.get('/api/v1/admin/infra/overview')).body;
    assert.ok(o.server.cpus >= 1 && o.server.memory.total > 0);
    assert.equal(o.database.quickCheck, 'ok'); assert.ok(o.database.counts.tenants >= 1);
    assert.ok(o.app.node.startsWith('v'));
    const b = await admin.post('/api/v1/admin/infra/backup');
    assert.equal(b.status, 200, JSON.stringify(b.body)); assert.match(b.body.file, /^recuperafone-\d{8}-\d{4}\.db\.gz$/);
    assert.ok(existsSync(join(dir, 'backups', b.body.file)));
    assert.equal((await admin.get('/api/v1/admin/infra/overview')).body.backups.app.length, 1);
    const store = ctx.client(); await store.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    assert.equal((await store.get('/api/v1/admin/infra/overview')).status, 403, 'loja não vê a infraestrutura');
  } finally { await ctx.stop(); rmSync(dir, { recursive: true, force: true }); }
});
