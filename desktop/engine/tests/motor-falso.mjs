// Motor de verdade com uma conexão de WhatsApp simulada, para e2e/windows.e2e.mjs (RF_MOTOR). Nada sai para o WhatsApp.
// Recebe ordens do teste e conta o que aconteceu por http://127.0.0.1 (RF_MOTOR_CTL).
import { EventEmitter } from 'node:events';
import { randomBytes } from 'node:crypto';
import { BufferJSON, Curve, initAuthCreds } from 'baileys';
import { start } from '../src/main.mjs';
import { Vault } from '../src/vault.mjs';
import { Engine } from '../src/engine.mjs';

/** Sessão inventada, no formato em que a Evolution guarda. */
export function evolutionSession(number) {
  const creds = { ...initAuthCreds(), me: { id: `${number}:7@s.whatsapp.net`, lid: '111222333444:7@lid', name: 'Loja' }, account: { details: randomBytes(20), accountSignature: randomBytes(64) }, registered: true };
  return { creds: JSON.stringify(creds, BufferJSON.replacer), keys: { 'pre-key-1': JSON.stringify(Curve.generateKeyPair(), BufferJSON.replacer), 'session-5511955550000.0': JSON.stringify(randomBytes(40), BufferJSON.replacer), 'lid-mapping-5511955550000': '"999888777"' } };
}

const CTL = process.env.RF_MOTOR_CTL;
if (CTL) {
  const seen = { pid: process.pid, opened: 0, number: null, sent: [], presence: [], read: [], loggedOut: 0 };
  let sock = null, out = 0;
  const makeSocket = (config) => {
    const creds = config.auth.creds;
    const s = {
      ev: new EventEmitter(), user: undefined,
      onWhatsApp: async (d) => [{ jid: `${d}@s.whatsapp.net`, exists: true }],
      presenceSubscribe: async () => {}, sendPresenceUpdate: async (k, j) => { seen.presence.push([k, j]); },
      sendMessage: async (jid, m) => { seen.sent.push({ jid, text: m.text ?? null, image: m.image?.length ?? 0, thumb: !!m.jpegThumbnail }); return { key: { id: 'OUT' + ++out + randomBytes(3).toString('hex'), remoteJid: jid, fromMe: true }, message: { conversation: m.text ?? '' } }; },
      readMessages: async (k) => { seen.read.push(...k); }, profilePictureUrl: async () => 'https://exemplo-malicioso.com/foto.jpg',
      updateMediaMessage: async (m) => m, signalRepository: { lidMapping: { getPNForLID: async () => null } },
      end: async () => {}, logout: async () => { seen.loggedOut++; },
      open: () => { s.user = { id: creds.me.id, lid: creds.me.lid }; seen.opened++; seen.number = creds.me.id.split(':')[0]; s.ev.emit('connection.update', { connection: 'open' }); },
      close: (code) => s.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: code } } } }),
      pair: (number) => {
        Object.assign(creds, { me: { id: `${number}:3@s.whatsapp.net`, name: 'Loja' }, account: { details: randomBytes(20) }, registered: true });
        s.ev.emit('creds.update', {}); s.ev.emit('connection.update', { isNewLogin: true }); s.close(515);
      },
    };
    sock = s;
    setTimeout(() => { if (sock === s) { if (creds.me?.id) s.open(); else s.ev.emit('connection.update', { qr: '2@' + randomBytes(120).toString('base64') + ',' + randomBytes(32).toString('base64') }); } }, 300);
    return s;
  };
  const act = {
    msg: (from, text, id) => sock?.ev.emit('messages.upsert', { type: 'notify', messages: [{ key: { id, remoteJid: `${from}@s.whatsapp.net`, fromMe: false }, message: { conversation: text }, messageTimestamp: Math.floor(Date.now() / 1000), pushName: 'Cliente Teste' }] }),
    pair: (n) => sock?.pair(n), close: (c) => sock?.close(c), die: () => process.exit(9),
  };
  void (async () => {
    for (;;) {
      try { const r = await (await fetch(CTL, { method: 'POST', body: JSON.stringify(seen) })).json(); if (r?.act) act[r.act[0]](...r.act.slice(1)); }
      catch { await new Promise((r) => setTimeout(r, 300)); }
    }
  })();
  // cada chip tem o seu motor e o seu cofre: o teste sabe de qual chip é este motor pelo nome do arquivo
  class ChipVault extends Vault { constructor(file, key) { super(file, key); seen.file = String(file).split(/[\\/]/).pop(); } }
  void start({ Vault: ChipVault, Engine, engineOptions: { makeSocket, getVersion: async () => [2, 3000, 1] } });
}
