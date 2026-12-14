// Testes do motor com uma conexão simulada: nada vai para o WhatsApp. Rode com: node desktop/engine/test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BufferJSON, initAuthCreds, addTransactionCapability, DEFAULT_CONNECTION_CONFIG, Curve, generateSignalPubKey } from 'baileys';
import { Vault } from '../src/vault.mjs';
import { openAuth, hasSession, importSession, exportSession, sessionNumber } from '../src/auth.mjs';
import { Engine, variants, silentLogger } from '../src/engine.mjs';
import { start } from '../src/main.mjs';

const makeLibSignalRepository = DEFAULT_CONNECTION_CONFIG.makeSignalRepository;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const end = Date.now() + ms; for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error('tempo esgotado'); await sleep(5); } };
const dir = mkdtempSync(join(tmpdir(), 'rf-motor-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
let n = 0;
const newVault = (key = randomBytes(32), file = join(dir, `c${n++}.db`)) => Object.assign(new Vault(file, key), { file, key });

/** Sessão no formato em que a Evolution guarda (creds dentro de outro JSON; chaves em BufferJSON). */
function evolutionSession(number = '5514999990000') {
  const creds = { ...initAuthCreds(), me: { id: `${number}:7@s.whatsapp.net`, lid: '111222333444:7@lid', name: 'Loja' }, account: { details: randomBytes(20), accountSignature: randomBytes(64) }, registered: true };
  return { creds: JSON.stringify(JSON.stringify(creds, BufferJSON.replacer)), keys: { 'pre-key-1': JSON.stringify(Curve.generateKeyPair(), BufferJSON.replacer), 'lid-mapping-5511955550000': '"999888777"', 'device-list-5511955550000': '["0"]', 'session-5511955550000.0': JSON.stringify(randomBytes(40), BufferJSON.replacer), 'tctoken-5511955550000@s.whatsapp.net': JSON.stringify({ token: randomBytes(8), timestamp: '1' }, BufferJSON.replacer) } };
}

function fakeSocket() {
  const sockets = [];
  const make = (config) => {
    const sock = {
      config, ev: new EventEmitter(), user: undefined, sent: [], presence: [], read: [], ended: 0, loggedOut: 0,
      onWhatsApp: async (d) => (d === '5511900000000' ? [] : [{ jid: `${d}@s.whatsapp.net`, exists: true }]),
      presenceSubscribe: async () => {}, sendPresenceUpdate: async (k, j) => { sock.presence.push([k, j]); },
      sendMessage: async (jid, m) => { sock.sent.push([jid, m]); return { key: { id: 'OUT' + sock.sent.length, remoteJid: jid, fromMe: true }, message: { conversation: m.text ?? '' } }; },
      readMessages: async (k) => { sock.read.push(...k); }, profilePictureUrl: async (j) => (j.startsWith('5511955550000') ? 'https://pps.whatsapp.net/x.jpg' : Promise.reject(new Error('404'))),
      updateMediaMessage: async (m) => m,
      signalRepository: { lidMapping: { getPNForLID: async (lid) => (lid === '999888777@lid' ? '5511955550000:0@s.whatsapp.net' : null) } },
      end: async () => { sock.ended++; }, logout: async () => { sock.loggedOut++; },
      open: () => { sock.user = { id: '5514999990000:7@s.whatsapp.net', lid: '111222333444:7@lid' }; sock.ev.emit('connection.update', { connection: 'open' }); },
      close: (code) => sock.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: code } } } }),
      qr: (t) => sock.ev.emit('connection.update', { qr: t }),
      msg: (m, type = 'notify') => sock.ev.emit('messages.upsert', { messages: [m], type }),
    };
    sockets.push(sock);
    return sock;
  };
  return { make, sockets, get last() { return sockets.at(-1); } };
}
function rig(vault = newVault(), scale = 0.002) {
  const f = fakeSocket(); const out = [];
  const engine = new Engine({ vault, emit: (t, v) => out.push([t, v]), makeSocket: f.make, getVersion: async () => [2, 3000, 1], scale });
  const of = (t) => out.filter((x) => x[0] === t).map((x) => x[1]);
  return { engine, f, out, of, vault, opened: async () => { engine.connect(); await until(() => f.last); f.last.open(); } };
}
const incoming = (id, jid, message, extra = {}) => ({ key: { id, remoteJid: jid, fromMe: false, ...extra }, message, messageTimestamp: 1_790_000_000, pushName: 'Cliente' });

test('cofre: nada em texto puro no disco, chave errada não abre, transação desfaz', () => {
  const v = newVault();
  v.set('session', 'k:session-5511955550000.0', 'SEGREDO-DA-CONVERSA');
  v.saveSent('ABC', 'MENSAGEM-ENVIADA');
  assert.equal(v.get('session', 'k:session-5511955550000.0'), 'SEGREDO-DA-CONVERSA');
  assert.equal(v.getSent('ABC'), 'MENSAGEM-ENVIADA');
  assert.throws(() => v.tx(() => { v.set('session', 'x', 1); throw new Error('falhou'); }));
  assert.equal(v.get('session', 'x'), undefined);
  v.saveSent('DEF', 'nova', Date.now() + 8 * 86_400_000);
  assert.equal(v.getSent('ABC'), undefined, 'mensagens de mais de 7 dias saem');
  v.close();
  const raw = ['', '-wal'].map((s) => (existsSync(v.file + s) ? readFileSync(v.file + s).toString('latin1') : '')).join('');
  for (const t of ['SEGREDO', 'MENSAGEM', '5511955550000', 'session-']) assert.ok(!raw.includes(t), t + ' apareceu no arquivo');
  assert.throws(() => new Vault(v.file, randomBytes(32)), (e) => e.code === 'VAULT_LOCKED');
  assert.doesNotThrow(() => new Vault(v.file, v.key).close());
});

test('sessão da produção: importa, lê como o Baileys espera e devolve igual', async () => {
  const v = newVault(), s = evolutionSession();
  assert.equal(hasSession(v), false);
  assert.deepEqual(importSession(v, s), { number: '5514999990000', keys: 5 });
  assert.equal(hasSession(v), true);
  const a = openAuth(v);
  assert.ok(Buffer.isBuffer(a.creds.noiseKey.private) || a.creds.noiseKey.private instanceof Uint8Array);
  const k = await a.keys.get('session', ['5511955550000.0', 'nao-existe']);
  assert.equal(k['5511955550000.0'].length, 40); assert.equal('nao-existe' in k, false);
  assert.equal((await a.keys.get('lid-mapping', ['5511955550000']))['5511955550000'], '999888777');
  await a.keys.set({ 'pre-key': { 1: null, 2: Curve.generateKeyPair() } });
  const e = exportSession(v);
  assert.deepEqual(Object.keys(e.keys).sort(), [...Object.keys(s.keys).filter((x) => x !== 'pre-key-1'), 'pre-key-2'].sort());
  assert.deepEqual(JSON.parse(e.creds), JSON.parse(JSON.parse(s.creds)));
  const v2 = newVault();
  importSession(v2, e);
  assert.equal(sessionNumber(v2), '5514999990000');
});

test('sessão inválida é recusada e não apaga a que existe', () => {
  const v = newVault(); importSession(v, evolutionSession());
  const bad = evolutionSession(); bad.keys['../x'] = '1';
  const semMe = evolutionSession(); const c = JSON.parse(JSON.parse(semMe.creds)); delete c.me; semMe.creds = JSON.stringify(c);
  for (const s of [null, {}, { creds: '{}', keys: {} }, { creds: 'x', keys: {} }, bad, semMe]) assert.throws(() => importSession(v, s));
  assert.equal(sessionNumber(v), '5514999990000');
});

test('conversa cifrada continua depois da mudança de casa (Signal de verdade)', async () => {
  const log = silentLogger();
  const mem = () => { const m = new Map(); return { m, get: async (t, ids) => Object.fromEntries(ids.filter((i) => m.has(`${t}-${i}`)).map((i) => [i, JSON.parse(m.get(`${t}-${i}`), BufferJSON.reviver)])), set: async (d) => { for (const t in d) for (const i in d[t]) d[t][i] == null ? m.delete(`${t}-${i}`) : m.set(`${t}-${i}`, JSON.stringify(d[t][i], BufferJSON.replacer)); } }; };
  const repo = (creds, keys) => makeLibSignalRepository({ creds, keys: addTransactionCapability(keys, log, { maxCommitRetries: 1, delayBetweenTriesMs: 1 }) }, log, async () => undefined);
  const loja = { ...initAuthCreds(), me: { id: '5514999990000:7@s.whatsapp.net' }, account: { details: randomBytes(4) } }, cliente = initAuthCreds();
  const kl = mem(), kc = mem();
  const pre = Curve.generateKeyPair();
  kl.m.set('pre-key-1', JSON.stringify(pre, BufferJSON.replacer));
  const L = repo(loja, kl), C = repo(cliente, kc);
  const jl = '5514999990000@s.whatsapp.net', jc = '5511955550000@s.whatsapp.net';
  await C.injectE2ESession({ jid: jl, session: { registrationId: loja.registrationId, identityKey: generateSignalPubKey(loja.signedIdentityKey.public), signedPreKey: { keyId: loja.signedPreKey.keyId, publicKey: generateSignalPubKey(loja.signedPreKey.keyPair.public), signature: loja.signedPreKey.signature }, preKey: { keyId: 1, publicKey: generateSignalPubKey(pre.public) } } });
  const say = async (R, to, t) => R.encryptMessage({ jid: to, data: Buffer.from(t) });
  const hear = async (R, from, e) => Buffer.from(await R.decryptMessage({ jid: from, ...e })).toString();
  assert.equal(await hear(L, jc, await say(C, jl, 'oi')), 'oi');
  assert.equal(await hear(C, jl, await say(L, jc, 'bom dia')), 'bom dia');
  assert.equal(await hear(L, jc, await say(C, jl, 'tem iPhone?')), 'tem iPhone?');
  // sai do servidor (Redis + Postgres da Evolution) e entra no computador da loja
  const v = newVault();
  importSession(v, { creds: JSON.stringify(JSON.stringify(loja, BufferJSON.replacer)), keys: Object.fromEntries(kl.m) });
  const a = openAuth(v), L2 = repo(a.creds, a.keys);
  assert.equal(await hear(L2, jc, await say(C, jl, 'ainda está aí?')), 'ainda está aí?');
  assert.equal(await hear(C, jl, await say(L2, jc, 'estou, agora do computador da loja')), 'estou, agora do computador da loja');
  // e volta
  const e = exportSession(v), kb = mem();
  for (const [k, x] of Object.entries(e.keys)) kb.m.set(k, x);
  const L3 = repo(JSON.parse(e.creds, BufferJSON.reviver), kb);
  assert.equal(await hear(L3, jc, await say(C, jl, 'e agora?')), 'e agora?');
  assert.equal(await hear(C, jl, await say(L3, jc, 'de volta ao servidor')), 'de volta ao servidor');
});

test('só conecta quando mandam; abre com a sessão guardada e conta o número', async () => {
  const v = newVault(); importSession(v, evolutionSession());
  const r = rig(v);
  await sleep(20); assert.equal(r.f.sockets.length, 0);
  await r.opened();
  assert.deepEqual(r.engine.state(), { waState: 'connected', number: '5514999990000' });
  const c = r.f.last.config;
  assert.equal(c.auth.creds.me.id, '5514999990000:7@s.whatsapp.net');
  assert.equal(c.markOnlineOnConnect, false); assert.equal(c.emitOwnEvents, false); assert.equal(c.syncFullHistory, false);
  assert.equal(c.shouldIgnoreJid('1@g.us'), true); assert.equal(c.shouldIgnoreJid('status@broadcast'), true); assert.equal(c.shouldIgnoreJid('55@s.whatsapp.net'), false);
  await r.engine.disconnect();
  assert.equal(r.f.last.ended, 1); assert.equal(r.f.last.loggedOut, 0, 'fechar não desconecta o aparelho');
  assert.equal(hasSession(v), true);
});

test('mensagens: texto, número oculto, celular da loja, foto; o resto é ignorado e nada repete', async () => {
  const r = rig(); await r.opened(); const s = r.f.last;
  s.msg(incoming('A1', '5511955550000@s.whatsapp.net', { conversation: 'oi' }));
  s.msg(incoming('A1', '5511955550000@s.whatsapp.net', { conversation: 'oi' }));
  s.msg(incoming('A2', '999888777@lid', { extendedTextMessage: { text: 'pelo lid' } }));
  s.msg(incoming('A3', '777@lid', { conversation: 'x' }, { remoteJidAlt: '5511944440000@s.whatsapp.net' }));
  s.msg(incoming('A4', '666@lid', { conversation: 'sem telefone' }));
  s.msg(incoming('A5', '5511955550000@s.whatsapp.net', { conversation: 'eu mesmo, do celular' }, { fromMe: true }));
  s.msg(incoming('A6', '5511955550000@s.whatsapp.net', { audioMessage: {} }, {}), 'append');
  for (const [id, jid, m] of [['B1', '1@g.us', { conversation: 'grupo' }], ['B2', 'status@broadcast', { conversation: 's' }], ['B3', '0@s.whatsapp.net', { conversation: 'oficial' }], ['B4', '5514999990000@s.whatsapp.net', { conversation: 'para mim' }], ['B5', '5511955550000@s.whatsapp.net', { protocolMessage: { type: 0 } }], ['B6', '5511955550000@s.whatsapp.net', { reactionMessage: { text: '👍' } }], ['B7', '5511955550000@s.whatsapp.net', null]]) s.msg(incoming(id, jid, m));
  await until(() => r.of('events').flat().length >= 5); await sleep(350);
  const ev = r.of('events').flat();
  assert.deepEqual(ev.map((e) => e.externalId).sort(), ['A1', 'A2', 'A3', 'A5', 'A6']);
  const g = (id) => ev.find((e) => e.externalId === id);
  assert.deepEqual(g('A1'), { kind: 'message', externalId: 'A1', from: '5511955550000@s.whatsapp.net', remoteJid: '5511955550000@s.whatsapp.net', fromMe: false, at: 1_790_000_000_000, pushName: 'Cliente', text: 'oi' });
  assert.equal(g('A2').from, '5511955550000@s.whatsapp.net'); assert.equal(g('A2').remoteJid, '999888777@lid');
  assert.equal(g('A3').from, '5511944440000@s.whatsapp.net');
  assert.equal(g('A5').fromMe, true); assert.equal(g('A5').pushName, undefined);
  assert.equal(g('A6').text, '[Áudio]');
  assert.equal(g('A6').audio.mimeType, 'audio/ogg; codecs=opus', 'a mensagem de voz vai como áudio (o servidor transcreve)');
});

test('ordens: digita e envia, corrige o 9º dígito, foto, áudio, lida, foto de perfil', async () => {
  const r = rig(); await r.opened(); const s = r.f.last;
  const go = async (type, args) => { const id = 'c' + Math.random(); await r.engine.command({ id, type, args }); return r.of('result').find((x) => x.id === id); };
  s.msg(incoming('Z1', '551498887777@s.whatsapp.net', { conversation: 'oi' }));
  await until(() => r.of('events').length);
  const a = await go('send_text', { to: '5514998887777', text: 'Olá https://exemplo.com', typingMs: 9000 });
  assert.equal(a.ok, true); assert.equal(a.data.externalId, 'OUT1');
  assert.deepEqual(s.sent[0], ['551498887777@s.whatsapp.net', { text: 'Olá https://exemplo.com', linkPreview: null }], 'responde no mesmo número de quem escreveu');
  assert.deepEqual(s.presence.map((p) => p[0]), ['composing', 'composing', 'paused']);
  assert.ok(await s.config.getMessage({ id: 'OUT1' }), 'guarda o que enviou para reenvio');
  assert.equal((await go('send_text', { to: '5511900000000', text: 'x' })).error, 'Este número não tem WhatsApp');
  assert.equal((await go('send_text', { to: 'abc', text: 'x' })).ok, false);
  const jpg = Buffer.from('ffd8ffe0', 'hex').toString('base64');
  assert.equal((await go('send_image', { to: '5511955550000', media: `data:image/png;base64,${jpg}`, caption: 'iPhone', thumb: jpg, width: 10, height: 20 })).ok, true);
  const img = s.sent[1][1]; assert.equal(img.mimetype, 'image/png'); assert.equal(img.caption, 'iPhone'); assert.equal(img.width, 10); assert.ok(Buffer.isBuffer(img.jpegThumbnail));
  assert.equal((await go('send_image', { to: '5511955550000', media: '' })).ok, false);
  await go('send_audio', { to: '5511955550000', base64: Buffer.from('OggS....').toString('base64'), recordingMs: 100 });
  assert.equal(s.sent[2][1].ptt, true); assert.equal(s.presence.at(-2)[0], 'recording');
  await go('send_audio', { to: '5511955550000', base64: Buffer.from('ID3.....').toString('base64') });
  assert.deepEqual([s.sent[3][1].ptt, s.sent[3][1].mimetype], [false, 'audio/mpeg']);
  assert.equal((await go('read', { remoteJid: '999888777@lid', messageId: 'M1' })).ok, true);
  assert.deepEqual(s.read, [{ remoteJid: '999888777@lid', id: 'M1', fromMe: false }]);
  assert.deepEqual((await go('avatar', { jid: '5511955550000' })).data, { url: 'https://pps.whatsapp.net/x.jpg' });
  assert.equal((await go('avatar', { jid: '5511911110000' })).data, null);
  assert.match((await go('apagar_tudo', {})).error, /ordem desconhecida/);
  assert.deepEqual(variants('551498887777'), ['551498887777', '5514998887777']); assert.deepEqual(variants('14155550100'), ['14155550100']);
});

test('queda: volta sozinho, e a ordem espera a reconexão', async () => {
  const r = rig(); await r.opened(); const s1 = r.f.last;
  s1.close(428);
  assert.equal(r.engine.state().waState, 'loading');
  const p = r.engine.command({ id: 'q', type: 'send_text', args: { to: '5511955550000', text: 'oi' } });
  await until(() => r.f.sockets.length === 2); r.f.last.open(); await p;
  assert.equal(r.of('result')[0].ok, true); assert.equal(s1.sent.length, 0); assert.equal(r.f.last.sent.length, 1);
  s1.msg(incoming('VELHA', '5511955550000@s.whatsapp.net', { conversation: 'da conexão antiga' }));
  await sleep(400); assert.equal(r.of('events').length, 0, 'conexão antiga não fala mais');
});

test('a mesma sessão abriu em outro lugar: para e não disputa', async () => {
  const v = newVault(); importSession(v, evolutionSession());
  const r = rig(v); await r.opened();
  r.f.last.close(440); await sleep(150);
  assert.equal(r.engine.phase, 'replaced'); assert.equal(r.f.sockets.length, 1); assert.equal(hasSession(v), true);
  void r.engine.again(); await until(() => r.f.sockets.length === 2);
});

test('aparelho removido no celular: limpa a sessão e espera a pessoa pedir outro QR', async () => {
  const v = newVault(); importSession(v, evolutionSession());
  const r = rig(v); await r.opened();
  r.f.last.close(401); await sleep(100);
  assert.equal(r.engine.phase, 'loggedout'); assert.equal(hasSession(v), false); assert.equal(r.f.sockets.length, 1);
  assert.equal(r.engine.state().waState, 'qr');
});

test('bloqueio do WhatsApp: para de tentar', async () => {
  const r = rig(); await r.opened(); r.f.last.close(403); await sleep(100);
  assert.equal(r.engine.phase, 'blocked'); assert.equal(r.f.sockets.length, 1);
});

test('QR: aparece na tela, reinicia ao parear e para depois de 3 rodadas sem leitura', async () => {
  const r = rig(); r.engine.connect(); await until(() => r.f.last);
  r.f.last.qr('https://wa.me/settings/linked_devices#a,b,c,d,1');
  const ui = r.of('ui').at(-1);
  assert.equal(ui.phase, 'qr'); assert.equal(ui.qr.bits.length, ui.qr.size ** 2); assert.match(ui.qr.bits, /^[01]+$/);
  assert.ok(!JSON.stringify(r.of('log')).includes('linked_devices'), 'o QR não vai para o registro');
  for (let i = 2; i <= 3; i++) { r.f.last.close(408); await until(() => r.f.sockets.length === i); r.f.last.qr('x' + i); }
  r.f.last.close(408); await sleep(100);
  assert.equal(r.engine.phase, 'qr-paused'); assert.equal(r.f.sockets.length, 3);
  await r.engine.again(); await until(() => r.f.sockets.length === 4);
  r.f.last.qr('y'); r.f.last.ev.emit('connection.update', { isNewLogin: true }); r.f.last.close(515);
  await until(() => r.f.sockets.length === 5); r.f.last.open(); assert.equal(r.engine.phase, 'open');
});

test('histórico do pareamento vira o formato do servidor', async () => {
  const r = rig(); await r.opened();
  r.f.last.ev.emit('messaging-history.set', { chats: [{ id: '5511955550000@s.whatsapp.net', unreadCount: 2 }, { id: '1@g.us', unreadCount: 9 }], messages: [incoming('H1', '5511955550000@s.whatsapp.net', { conversation: 'antiga' }), { ...incoming('H2', '999888777@lid', { imageMessage: { caption: 'foto' } }), messageTimestamp: 1_790_000_100 }, incoming('H3', '1@g.us', { conversation: 'grupo' })] });
  await sleep(20);
  await r.engine.command({ id: 'h', type: 'history', args: { since: 0, maxMessages: 10 } });
  const d = r.of('result').find((x) => x.id === 'h').data;
  assert.deepEqual(d.unread, [{ chat: '5511955550000@s.whatsapp.net', from: '5511955550000@s.whatsapp.net', count: 2 }]);
  assert.deepEqual(d.messages.map((m) => [m.externalId, m.from, m.text, m.kind]), [['H2', '5511955550000@s.whatsapp.net', '[Imagem] foto', 'image'], ['H1', '5511955550000@s.whatsapp.net', 'antiga', 'text']]);
});

test('voltou da suspensão: abre outra conexão na hora', async () => {
  const r = rig(); await r.opened(); await r.engine.resumed(); await until(() => r.f.sockets.length === 2);
  assert.equal(r.f.sockets[0].ended, 1);
});

test('protocolo com o programa: linhas JSON, importar, exportar e sair; nada de segredo na saída', async () => {
  const input = new PassThrough(), output = new PassThrough(); let text = ''; output.on('data', (d) => (text += d)); let code = null;
  const f = fakeSocket(), file = join(dir, `p${n++}.db`);
  void start({ Vault, Engine, engineOptions: { makeSocket: f.make, getVersion: async () => null, scale: 0.002 }, input, output, exit: (c) => { code = c; } });
  const send = (o) => input.write(JSON.stringify(o) + '\n');
  const line = (t) => until(() => text.split('\n').filter(Boolean).map((l) => JSON.parse(l)).findLast((l) => l.t === t));
  send({ type: 'connect' }); await sleep(20); assert.equal(text, '', 'sem a chave nada acontece');
  send({ type: 'init', key: randomBytes(32).toString('base64'), file }); await line('ready');
  const s = evolutionSession();
  send({ type: 'import', session: s });
  assert.deepEqual(JSON.parse((await line('imported')).json), { ok: true, data: { number: '5514999990000' } });
  send({ type: 'connect' }); await until(() => f.last); f.last.open();
  send({ type: 'command', cmd: { id: 'k1', type: 'send_text', args: { to: '5511955550000', text: 'oi' } } });
  assert.equal(JSON.parse((await line('result')).json).ok, true);
  console.log('chave vazada'); assert.ok(!text.includes('chave vazada'));
  const noise = JSON.parse(JSON.parse(s.creds)).noiseKey.private.data;
  assert.ok(!text.includes(noise), 'credencial apareceu na saída');
  send({ type: 'export' }); const ex = JSON.parse((await line('exported')).json); assert.equal(ex.ok, true); assert.equal(Object.keys(ex.data.keys).length, 5);
  send({ type: 'forget' }); await line('forgotten');
  send({ type: 'import', session: { creds: '{}', keys: {} } }); await until(() => text.includes('incompleta'));
  input.end(); await until(() => code === 0);
});
