// Roda dentro da rede de teste: cria duas lojas com sessões inventadas e confere a troca de casa de uma delas.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire('/evolution/');
const { Pool } = require('pg'); const { createClient } = require('redis');
const { initAuthCreds, BufferJSON, Curve } = await import('/evolution/node_modules/baileys/lib/index.js');
const db = new Pool({ connectionString: 'postgresql://evolution:teste@postgres:5432/evolution' });
const redis = createClient({ url: 'redis://redis:6379/1' }); await redis.connect();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, w) => { const e = Date.now() + ms; for (;;) { const v = await fn().catch(() => null); if (v) return v; if (Date.now() > e) throw new Error('tempo: ' + w); await sleep(500); } };
const evo = async (m, p, b) => { const r = await fetch('http://evolution:8080' + p, { method: m, headers: { apikey: 'chave-de-teste', 'content-type': 'application/json' }, body: b && JSON.stringify(b) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const cofre = async (p, b, token = 'token-de-teste-com-mais-de-32-caracteres') => { const r = await fetch('http://cofre:8082' + p, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
const state = async (n) => (await evo('GET', '/instance/connectionState/' + n)).body?.instance?.state;
const idOf = async (n) => (await db.query('SELECT id FROM "Instance" WHERE name=$1', [n])).rows[0].id;
const row = async (id) => (await db.query('SELECT creds FROM "Session" WHERE "sessionId"=$1', [id])).rows[0]?.creds ?? null;
const ok = (m) => console.log('ok  ' + m);
const phase = process.argv[2];

if (phase === 'preparar') {
  await until(() => evo('GET', '/').then((r) => r.status === 200), 120000, 'evolution');
  for (const [name, num] of [['rf-teste', '5514900000001'], ['rf-outra', '5514900000002']]) {
    const c = await evo('POST', '/instance/create', { instanceName: name, integration: 'WHATSAPP-BAILEYS', qrcode: false });
    assert.ok(c.status < 300, 'criar ' + c.status);
    const id = await idOf(name);
    const creds = { ...initAuthCreds(), me: { id: `${num}:9@s.whatsapp.net`, lid: '1:9@lid' }, account: { details: 'AA==' }, registered: true };
    await db.query('DELETE FROM "Session" WHERE "sessionId"=$1', [id]);
    await db.query('INSERT INTO "Session"(id,"sessionId",creds) VALUES($1,$2,$3)', ['s' + id.slice(0, 8), id, JSON.stringify(JSON.stringify(creds, BufferJSON.replacer))]);
    await redis.hSet('evolution:instance:' + id, { 'pre-key-1': JSON.stringify(Curve.generateKeyPair(), BufferJSON.replacer), 'session-5511955550000.0': '{"_sessions":{}}', 'lid-mapping-5511955550000': '"123"' });
    await db.query(`UPDATE "Instance" SET "connectionStatus"='open' WHERE id=$1`, [id]);
  }
  console.log('preparado');
  process.exit(0);
}

// CVE-2026-48063: chaves mandadas por um contato são descartadas; as do próprio celular valem; apagar/editar segue igual
{
  const { processMessage } = { processMessage: (await import('/evolution/node_modules/baileys/lib/Utils/process-message.js')).default };
  const { proto } = await import('/evolution/node_modules/baileys/lib/index.js');
  const T = proto.Message.ProtocolMessage.Type;
  const run = async (fromMe, protocolMessage) => {
    const sets = [], evs = [];
    await processMessage({ key: { remoteJid: '5511955550000@s.whatsapp.net', fromMe, id: 'X' }, message: { protocolMessage }, messageTimestamp: 1 }, {
      shouldProcessHistoryMsg: false, creds: { me: { id: '5514900000001:9@s.whatsapp.net' }, accountSettings: {} }, options: {}, placeholderResendCache: undefined,
      keyStore: { get: async () => ({}), set: async (d) => sets.push(d), transaction: async (f) => f() }, ev: { emit: (n) => evs.push(n) }, signalRepository: {}, logger: undefined, getMessage: async () => undefined,
    });
    return { sets: sets.length, evs };
  };
  const share = { type: T.APP_STATE_SYNC_KEY_SHARE, appStateSyncKeyShare: { keys: [{ keyId: { keyId: Buffer.from('k') }, keyData: { keyData: Buffer.alloc(32) } }] } };
  assert.equal((await run(false, share)).sets, 0); assert.equal((await run(true, share)).sets, 1);
  assert.ok((await run(false, { type: T.REVOKE, key: { id: 'Y', remoteJid: '5511955550000@s.whatsapp.net', fromMe: false } })).evs.includes('messages.update'));
  ok('CVE-2026-48063: chave forjada por um contato é descartada; a do próprio celular vale');
}

const A = await idOf('rf-teste'), B = await idOf('rf-outra');
await until(async () => (await state('rf-teste')) === 'connecting' && (await state('rf-outra')) === 'connecting', 120000, 'as duas conectando');
const wa = async () => (await fetch('http://wa:8090/')).json();
await until(async () => (await wa()).open === 2, 60000, 'duas conexões');
ok('duas lojas com conexão aberta no WhatsApp falso');
const before = await row(A);
const meA = JSON.parse(JSON.parse(before)).me.id;

assert.equal((await cofre('/release', { instance: 'rf-teste' }, 'token-errado-token-errado-token-errado')).status, 401);
assert.equal((await cofre('/release', { instance: '../x' })).status, 400);
assert.deepEqual((await cofre('/release', { instance: 'nao-existe' })).session, null);
ok('token errado e nome inválido recusados');

const t0 = Date.now();
const [r, dup] = await Promise.all([cofre('/release', { instance: 'rf-teste' }), sleep(400).then(() => cofre('/release', { instance: 'rf-teste' }))]);
assert.equal(r.status, 200, JSON.stringify(r).slice(0, 200));
assert.equal(dup.status, 409, 'dois pedidos ao mesmo tempo');
assert.equal(JSON.parse(r.session.creds).me.id, meA);
assert.deepEqual(JSON.parse(r.session.creds), JSON.parse(JSON.parse(before)), 'credenciais idênticas');
assert.deepEqual(Object.keys(r.session.keys).sort(), ['lid-mapping-5511955550000', 'pre-key-1', 'session-5511955550000.0']);
assert.equal(await row(A), null); assert.equal(await redis.exists('evolution:instance:' + A), 0);
assert.equal(await state('rf-teste'), 'close');
assert.equal((await cofre('/where', { instance: 'rf-teste' })).here, false); assert.equal((await cofre('/where', { instance: 'rf-outra' })).here, true);
ok(`sessão entregue em ${Date.now() - t0} ms e apagada do servidor`);

assert.ok(await row(B)); assert.equal(await redis.exists('evolution:instance:' + B), 1); assert.notEqual(await state('rf-outra'), 'close');
await sleep(45000); // mais que um ciclo de reconexão da Evolution
assert.equal(await state('rf-teste'), 'close'); assert.equal(await row(A), null, 'a Evolution não recriou a sessão');
assert.ok(await row(B)); await until(async () => (await wa()).open === 1, 30000, 'só a outra loja conectada');
ok('a loja entregue não volta a conectar; a outra segue conectada, com a sessão dela');

const again = await cofre('/release', { instance: 'rf-teste' });
assert.deepEqual(again.session, r.session); ok('entrega que falhou no meio: o segundo pedido devolve a mesma sessão');
await cofre('/confirm', { instance: 'rf-teste' });
assert.equal((await cofre('/release', { instance: 'rf-teste' })).session, null); ok('depois de confirmada, a cópia sai do servidor');

assert.equal((await cofre('/restore', { instance: 'rf-teste', session: { creds: '{}', keys: {} } })).status, 400);
const back = { creds: r.session.creds, keys: { ...r.session.keys, 'identity-key-x': '"a"', 'session-5511944440000.0': '{"_sessions":{"n":1}}' } };
const rest = await cofre('/restore', { instance: 'rf-teste', session: back });
assert.equal(rest.status, 200, JSON.stringify(rest)); assert.equal(rest.open, false, 'o WhatsApp falso nunca termina de abrir');
assert.deepEqual(JSON.parse(JSON.parse(await row(A))), JSON.parse(JSON.parse(before)));
assert.deepEqual((await redis.hKeys('evolution:instance:' + A)).sort(), ['lid-mapping-5511955550000', 'pre-key-1', 'session-5511944440000.0', 'session-5511955550000.0']);
const base = (await wa()).total; await until(async () => { const w = await wa(); return w.open === 2 || w.total >= base + 4; }, 200000, 'reconectou');
assert.equal(await state('rf-teste'), 'connecting');
assert.equal((await cofre('/where', { instance: 'rf-teste' })).here, true);
ok('sessão devolvida: a Evolution voltou a conectar com ela');
const dupRest = await cofre('/restore', { instance: 'rf-teste', session: back });
assert.equal(dupRest.status, 409); ok('não aceita devolver por cima de uma conexão viva');
const r2 = await cofre('/release', { instance: 'rf-teste' });
assert.equal(r2.status, 200); assert.equal(Object.keys(r2.session.keys).length, 4); ok('e pode sair de novo');
void createHash;
console.log('tudo certo');
process.exit(0);
