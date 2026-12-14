import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { startTestApp, Client } from '../helpers/testApp';
import type { SessionVault, WhatsAppSession } from '../../src/ports';
import { HttpSessionVault, VaultUnknownError } from '../../src/infrastructure/whatsapp/HttpSessionVault';
import { DomainError } from '../../src/domain/errors';
import type { BridgeHub } from '../../src/infrastructure/whatsapp/BrowserBridge';

const T = 't_aurora';
const INST = 'rf-t_aurora';
const PASS = 'Recupera@2026';
const SESSION: WhatsAppSession = { creds: '{"me":{"id":"5514982239213:9@s.whatsapp.net"}}', keys: { 'pre-key-1': '{"a":1}', 'session-5511955550000.0': '{}' } };
const tick = () => new Promise((r) => setTimeout(r, 20));

/** Cofre de mentira com o mesmo contrato: guarda onde cada sessão está. */
class FakeVault implements SessionVault {
  here = new Map<string, WhatsAppSession>(); copies = new Map<string, WhatsAppSession>(); calls: string[] = [];
  fail: Error | null = null; open = true; gate: Promise<void> | null = null; onRestore: (() => void) | null = null;
  async release(n: string) {
    this.calls.push('release ' + n); if (this.gate) await this.gate; if (this.fail) throw this.fail;
    const s = this.here.get(n); if (!s) return this.copies.get(n) ?? null;
    this.here.delete(n); this.copies.set(n, s); return s;
  }
  async confirm(n: string) { this.calls.push('confirm ' + n); this.copies.delete(n); }
  async restore(n: string, s: WhatsAppSession) { this.calls.push('restore ' + n); this.onRestore?.(); if (this.fail) throw this.fail; this.here.set(n, s); return { open: this.open }; }
}
async function setup(withVault = true) {
  const ctx = await startTestApp({ seed: true });
  const d = ctx.app.deps; const vault = new FakeVault();
  vault.here.set(INST, SESSION);
  if (withVault) d.sessionVault = vault;
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', PASS);
  const stop = async () => { (d.bridge as BridgeHub).stop(); await ctx.stop(); };
  const pc = (token: string) => { const c = new Client(ctx.base); const h = { authorization: `Bearer ${token}` }; return { hello: (b: any = {}) => c.post('/api/v1/bridge/hello', { waState: 'connected', number: '5514982239213', version: '2.0.0 Windows', ...b }, h), back: (b: any) => c.post('/api/v1/bridge/return', b, h) }; };
  const inst = () => d.repos.instances.getByTenant(T)!;
  const claim = (b: any = {}) => owner.post('/api/v1/whatsapp/local/claim', { password: PASS, version: '2.0.0', ...b });
  return { ctx, d, vault, owner, stop, pc, inst, claim };
}

test('programa do Windows: o dono leva a sessão do servidor para o computador, sem QR, e devolve depois', async () => {
  const { d, vault, owner, stop, pc, inst, claim } = await setup();
  try {
    assert.equal(inst().mode, 'server'); assert.equal(inst().status, 'connected');
    const r = await claim();
    assert.equal(r.status, 200, JSON.stringify(r.body)); assert.match(r.body.token, /^rfc_/); assert.deepEqual(r.body.session, SESSION);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(inst().mode, 'browser'); assert.equal(inst().status, 'disconnected'); assert.equal(vault.here.size, 0);

    // a entrega falhou no meio (o computador não recebeu): pedir de novo traz a mesma sessão e troca o código
    const again = await claim();
    assert.deepEqual(again.body.session, SESSION);
    assert.equal((await pc(r.body.token).hello()).status, 401);

    // conectando ainda não confirma; conectado confirma uma vez só, e o servidor diz que aceita de volta
    const c = pc(again.body.token);
    await c.hello({ waState: 'loading' }); await tick();
    assert.ok(!vault.calls.includes('confirm ' + INST));
    const h = await c.hello(); await c.hello(); await tick();
    assert.equal(h.body.active, true); assert.equal(h.body.local, true);
    assert.equal(vault.calls.filter((x) => x.startsWith('confirm')).length, 1); assert.equal(vault.copies.size, 0);
    assert.equal(inst().status, 'connected');

    // devolução: o modo já é "servidor" quando a Evolution religa (a primeira mensagem não se perde)
    let modeAtRestore = ''; vault.onRestore = () => { modeAtRestore = inst().mode!; };
    const newer = { creds: SESSION.creds, keys: { ...SESSION.keys, 'session-x': '{"n":2}' } };
    const b = await c.back({ session: newer });
    assert.equal(b.status, 200, JSON.stringify(b.body)); assert.equal(b.body.open, true);
    assert.equal(modeAtRestore, 'server'); assert.deepEqual(vault.here.get(INST), newer);
    assert.equal(inst().mode, 'server'); assert.equal(inst().status, 'connected'); assert.equal(inst().connectorHash, null);
    assert.equal((await c.hello()).status, 401, 'o computador perde o código');
    assert.equal((await owner.get('/api/v1/whatsapp/status')).body.mode, 'server');

    const acts = d.repos.audit.list({ tenantId: T, limit: 200 } as any) as any;
    const log = JSON.stringify(acts);
    assert.ok(log.includes('whatsapp.local.claimed') && log.includes('whatsapp.local.returned'));
    assert.ok(!log.includes('pre-key') && !log.includes('5514982239213:9'), 'nada da sessão na auditoria');
  } finally { await stop(); }
});

test('levar a sessão exige o dono e a senha; nada muda quando a senha está errada ou o cofre falha', async () => {
  const { ctx, vault, owner, stop, inst, claim } = await setup();
  try {
    assert.equal((await claim({ password: 'errada' })).status, 401);
    assert.equal((await claim({ password: '' })).status, 400);
    assert.equal((await new Client(ctx.base).post('/api/v1/whatsapp/local/claim', { password: PASS })).status, 401);
    const agent = ctx.client(); await agent.login('bia@lojaaurora.com.br', 'Equipe@2026');
    assert.equal((await agent.post('/api/v1/whatsapp/local/claim', { password: 'Equipe@2026' })).status, 403);
    assert.deepEqual(vault.calls, []); assert.equal(inst().mode, 'server');

    for (const e of [new DomainError('UPSTREAM', 'a conexão não parou a tempo; nada foi mudado'), new VaultUnknownError()]) {
      vault.fail = e;
      const r = await claim();
      assert.equal(r.status, 502); assert.equal(r.body.error.message, e.message); assert.equal(r.body.session, undefined);
      assert.equal(inst().mode, 'server'); assert.equal(inst().status, 'connected'); assert.equal(inst().connectorHash ?? null, null);
    }
    vault.fail = null;

    // dois pedidos ao mesmo tempo: só um leva
    let free!: () => void; vault.gate = new Promise((r) => { free = r; });
    const p = claim();
    for (let i = 0; i < 100 && vault.calls.length < 3; i++) await tick();
    const second = await claim();
    assert.equal(second.status, 409);
    free(); assert.equal((await p).status, 200);
    void owner;
  } finally { await stop(); }
});

test('devolver: recusa formato errado, loja já no servidor e, se o cofre recusar, a loja continua no computador', async () => {
  const { ctx, vault, d, owner, stop, pc, inst, claim } = await setup();
  try {
    const { body } = await claim(); const c = pc(body.token); await c.hello();
    // sem o código da loja, o corpo nem é lido (nem JSON inválido chega a ser avaliado)
    const raw = await ctx.client().req('POST', '/api/v1/bridge/return', '{quebrado', { authorization: 'Bearer rfc_invalido_invalido_invalido' });
    assert.equal(raw.status, 401);
    for (const session of [null, {}, { creds: 1, keys: {} }, { creds: '{}', keys: [] }]) assert.equal((await c.back({ session })).status, 400);
    assert.equal(inst().mode, 'browser');

    vault.fail = new DomainError('CONFLICT', 'a Evolution está conectando esta loja');
    assert.equal((await c.back({ session: SESSION })).status, 409);
    assert.equal(inst().mode, 'browser'); assert.equal(inst().status, 'connected'); assert.equal((await c.hello()).body.active, true);

    // sem saber de que lado a sessão ficou: o computador não pode reconectar por cima
    vault.fail = new VaultUnknownError();
    assert.equal((await c.back({ session: SESSION })).status, 502);
    assert.equal(inst().mode, 'server'); assert.equal((await c.hello()).body.active, false);
    vault.fail = null;
    assert.equal((await c.back({ session: SESSION })).status, 409, 'já está no servidor');

    // ainda conectando: o status vem depois, pelo aviso da Evolution
    const two = await claim(); vault.open = false;
    const r = await pc(two.body.token).back({ session: SESSION });
    assert.equal(r.status, 200); assert.equal(r.body.open, false); assert.equal(inst().status, 'disconnected');

    // loja que nunca teve conexão no servidor não tem para onde devolver
    const three = await claim();
    d.repos.instances.upsert({ ...inst(), tokenEnc: null });
    const pc3 = pc(three.body.token);
    assert.equal((await pc3.hello()).body.local, false);
    assert.equal((await pc3.back({ session: SESSION })).status, 409);
    void owner;
  } finally { await stop(); }
});

test('sem cofre ou sem sessão no servidor: entra do mesmo jeito e o programa mostra o QR', async () => {
  const a = await setup(false);
  try {
    const r = await a.claim();
    assert.equal(r.status, 200); assert.equal(r.body.session, null); assert.equal(a.inst().mode, 'browser');
    assert.equal((await a.pc(r.body.token).hello()).body.local, false);
  } finally { await a.stop(); }
  const b = await setup(); b.vault.here.clear();
  try { assert.equal((await b.claim()).body.session, null); } finally { await b.stop(); }
});

test('cofre por HTTP: token, erros e a dúvida na devolução', async () => {
  let reply: (path: string) => { status?: number; body?: unknown; drop?: boolean } = () => ({ body: {} });
  const seen: { path: string; auth: string }[] = [];
  const srv = createServer((q, r) => {
    seen.push({ path: q.url!, auth: String(q.headers.authorization) });
    q.resume();
    q.on('end', () => { const x = reply(q.url!); if (x.drop) { q.socket.destroy(); return; } r.writeHead(x.status ?? 200, { 'content-type': 'application/json' }); r.end(JSON.stringify(x.body ?? null)); });
  });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
  const v = new HttpSessionVault(`http://127.0.0.1:${(srv.address() as any).port}/`, 't'.repeat(40), fetch, 1);
  const unknown = (e: any) => e instanceof VaultUnknownError;
  try {
    reply = () => ({ body: { session: SESSION } });
    assert.deepEqual(await v.release(INST), SESSION);
    assert.deepEqual(seen[0], { path: '/release', auth: 'Bearer ' + 't'.repeat(40) });
    reply = () => ({ body: { session: null } }); assert.equal(await v.release(INST), null);
    reply = () => ({ body: { session: { creds: 1 } } }); await assert.rejects(v.release(INST), unknown);
    reply = () => ({ status: 504, body: { error: 'nada foi mudado' } }); await assert.rejects(v.release(INST), (e: any) => e.code === 'UPSTREAM' && e.message === 'nada foi mudado' && !unknown(e));
    reply = () => ({ status: 409, body: { error: 'em andamento' } }); await assert.rejects(v.release(INST), (e: any) => e.code === 'CONFLICT');
    reply = () => ({ status: 404, body: { error: 'não existe' } }); await assert.rejects(v.release(INST), (e: any) => e.code === 'UPSTREAM', 'nunca vira 404 para o programa');
    reply = () => ({ status: 401, body: { error: 'não autorizado' } }); await assert.rejects(v.release(INST), (e: any) => !/autorizado/.test(e.message));
    reply = () => ({ drop: true }); await assert.rejects(v.release(INST), unknown);

    reply = () => ({ body: { ok: true, open: true } }); assert.deepEqual(await v.restore(INST, SESSION), { open: true });
    // caiu no meio, mas a sessão entrou
    reply = (p) => (p === '/restore' ? { drop: true } : { body: { here: true, open: false } }); assert.deepEqual(await v.restore(INST, SESSION), { open: false });
    // caiu no meio e não entrou: erro certo, a loja continua no computador
    reply = (p) => (p === '/restore' ? { status: 500, body: {} } : { body: { here: false } }); await assert.rejects(v.restore(INST, SESSION), (e: any) => !unknown(e) && e.code === 'UPSTREAM');
    // ninguém responde: não dá para saber
    reply = () => ({ drop: true }); await assert.rejects(v.restore(INST, SESSION), unknown);
    reply = (p) => (p === '/restore' ? { drop: true } : { status: 409, body: { error: 'em andamento' } }); await assert.rejects(v.restore(INST, SESSION), unknown);
  } finally { srv.close(); }
});
