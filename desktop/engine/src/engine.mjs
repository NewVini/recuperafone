// Motor do WhatsApp da loja: uma conexão (Baileys) com a internet da loja. Quem decide o que responder é o servidor do
// Recuperafone; aqui só se conecta, entrega as mensagens que chegam e executa as ordens (digitar, enviar, ler...).
import makeWASocket, { DisconnectReason, downloadMediaMessage, fetchLatestWaWebVersion, jidNormalizedUser, proto, makeCacheableSignalKeyStore } from 'baileys';
import QRCode from 'qrcode';
import { release } from 'node:os';
import { openAuth, hasSession, sessionNumber, importSession, exportSession, clearSession } from './auth.mjs';
import { toEvent, describe, isPerson, asPn, phoneOf, revokedId } from './messages.mjs';

const QR_ROUNDS = 3; // cada rodada dura uns 2 minutos; depois a pessoa pede outro código na tela
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(what)), ms); })]).finally(() => clearTimeout(t)); };

/** Celular do Brasil com e sem o 9º dígito são o mesmo cliente. */
export function variants(digits) {
  const m = /^55(\d{2})(9?)(\d{8})$/.exec(digits);
  if (!m) return [digits];
  return m[2] ? [digits, `55${m[1]}${m[3]}`] : [digits, `55${m[1]}9${m[3]}`];
}

class Lru extends Map {
  constructor(max) { super(); this.max = max; }
  set(k, v) { super.delete(k); super.set(k, v); if (this.size > this.max) super.delete(this.keys().next().value); return this; }
}

export const silentLogger = (log = () => {}) => {
  const l = { level: 'warn', child: () => l, trace() {}, debug() {}, info() {}, warn() {}, error: (o, m) => log('baileys: ' + String(m ?? (typeof o === 'string' ? o : '')).slice(0, 120)), fatal() {} };
  return l;
};

export class Engine {
  /** emit(tipo, valor): 'state' | 'events' | 'result' | 'ui' | 'log' */
  constructor({ vault, emit, makeSocket = makeWASocket, getVersion, scale = 1 }) {
    Object.assign(this, { vault, emit, makeSocket, scale });
    this.getVersion = getVersion ?? latestVersion();
    this.phase = 'idle'; this.detail = null;
    this.want = false; this.sock = null; this.gen = 0; this.fails = 0; this.qrRounds = 0; this.qr = null;
    this.known = new Lru(5000); this.seen = new Lru(3000);
    this.chains = new Map(); this.outbox = []; this.outTimer = null; this.noPhone = 0;
    this.hist = { messages: [], unread: new Map(), at: 0, pairedAt: 0 };
    this.retries = cache(); this.devices = cache();
    this.openWaiters = new Set();
  }
  log(m) { this.emit('log', m); }
  wait(ms) { return pause(ms * this.scale); }

  // ---------- situação ----------
  get number() { const id = this.sock?.user?.id; return id ? jidNormalizedUser(id).split('@')[0] : sessionNumber(this.vault); }
  state() {
    const waState = this.phase === 'open' ? 'connected' : ['qr', 'qr-paused', 'loggedout'].includes(this.phase) ? 'qr' : 'loading';
    return { waState, number: this.phase === 'open' ? this.number : null };
  }
  ui() { return { phase: this.phase, detail: this.detail, qr: this.qr && qrMatrix(this.qr), session: hasSession(this.vault), number: this.number }; }
  report() { this.emit('state', this.state()); this.emit('ui', this.ui()); }
  setPhase(p, detail = null) {
    if (p !== this.phase) this.log('whatsapp: ' + p + (detail ? ' (' + detail + ')' : ''));
    this.phase = p; this.detail = detail;
    if (p !== 'qr') this.qr = null;
    if (p === 'open') { for (const w of this.openWaiters) w(true); this.openWaiters.clear(); }
    this.report();
  }

  // ---------- conexão ----------
  /** Só é chamado quando o servidor confirma que esta loja usa este computador. */
  connect() {
    if (this.want) return;
    this.want = true; this.fails = 0; this.qrRounds = 0;
    void this.open();
  }
  /** Fecha sem desconectar o aparelho do celular. */
  async disconnect(phase = 'idle', detail = null) {
    this.want = false;
    await this.closeSocket();
    this.setPhase(phase, detail);
  }
  /** Pedido da pessoa na tela: outro QR, ou voltar a conectar aqui depois de outra sessão ter assumido. */
  async again() { this.want = false; await this.closeSocket(); this.connect(); }

  async closeSocket() {
    const s = this.sock, save = this.saveCreds;
    this.gen++; this.sock = null; this.saveCreds = null;
    clearTimeout(this.reopenTimer);
    if (!s) return;
    try { await withTimeout(Promise.resolve(s.end(undefined)), 5000, 'fechar'); } catch { /* já caiu */ }
    try { save?.(); } catch { /* cofre fechado */ }
  }

  async open() {
    const gen = ++this.gen;
    this.setPhase('connecting');
    let auth, version;
    try { auth = openAuth(this.vault); } catch (e) { this.want = false; this.setPhase('error', e.code === 'VAULT_LOCKED' ? 'cofre' : 'dados'); return; }
    version = await this.getVersion();
    if (gen !== this.gen || !this.want) return;
    const logger = silentLogger((m) => this.log(m));
    let sock;
    try {
      sock = this.makeSocket({
        ...(version ? { version } : {}),
        auth: { creds: auth.creds, keys: makeCacheableSignalKeyStore(auth.keys, logger) },
        logger,
        browser: ['Recuperafone', 'Chrome', release()], // o mesmo nome que a loja já vê em Aparelhos conectados
        countryCode: 'BR',
        markOnlineOnConnect: false, // o celular da loja continua recebendo as notificações
        emitOwnEvents: false,
        syncFullHistory: true, // histórico completo no pareamento inicial, para "Sincronizar conversas" trazer o que o chip já tinha
        generateHighQualityLinkPreview: false,
        retryRequestDelayMs: 350, maxMsgRetryCount: 4, connectTimeoutMs: 30_000, keepAliveIntervalMs: 30_000, qrTimeout: 45_000,
        msgRetryCounterCache: this.retries, userDevicesCache: this.devices,
        shouldIgnoreJid: (jid) => typeof jid === 'string' && /@(g\.us|broadcast|newsletter)$/.test(jid),
        getMessage: async (key) => { const b = key?.id && this.vault.getSent(key.id); return b ? proto.Message.decode(Buffer.from(b, 'base64')) : undefined; },
      });
    } catch (e) { this.log('conexão: ' + (e?.message ?? e)); this.retryLater(gen); return; }
    this.sock = sock; this.saveCreds = auth.saveCreds;
    const mine = (fn) => (...a) => { if (gen === this.gen) return fn(...a); };
    sock.ev.on('creds.update', mine(() => auth.saveCreds()));
    sock.ev.on('connection.update', mine((u) => this.onConnection(u, gen)));
    sock.ev.on('messages.upsert', mine((u) => this.onMessages(u.messages ?? [])));
    sock.ev.on('messaging-history.set', mine((h) => this.onHistory(h)));
  }

  onConnection({ connection, lastDisconnect, qr, isNewLogin }, gen) {
    if (isNewLogin) { this.hist.pairedAt = Date.now(); this.log('whatsapp: pareado'); }
    if (qr) { this.qr = qr; this.fails = 0; if (this.phase === 'qr') this.emit('ui', this.ui()); else this.setPhase('qr'); return; }
    if (connection === 'open') { this.fails = 0; this.qrRounds = 0; this.setPhase('open'); return; }
    if (connection !== 'close') return;
    const code = lastDisconnect?.error?.output?.statusCode ?? 0;
    const wasQr = this.phase === 'qr';
    this.sock = null; this.gen++; // nada mais desta conexão conta
    gen = this.gen;
    if (!this.want) return this.setPhase('idle');
    switch (code) {
      case DisconnectReason.restartRequired: void this.open(); return; // logo depois de ler o QR
      case DisconnectReason.loggedOut: // a loja removeu este aparelho no celular
        this.want = false; clearSession(this.vault); this.setPhase('loggedout'); return;
      case DisconnectReason.connectionReplaced: // a mesma sessão abriu em outro lugar: não disputa
        this.want = false; this.setPhase('replaced'); return;
      case DisconnectReason.forbidden: case 402: case 406:
        this.want = false; this.setPhase('blocked', String(code)); return;
      case DisconnectReason.timedOut:
        if (wasQr && ++this.qrRounds >= QR_ROUNDS) { this.want = false; this.setPhase('qr-paused'); return; }
    }
    this.setPhase('connecting', code ? String(code) : null);
    this.retryLater(gen);
  }
  retryLater(gen) {
    const base = Math.min(2000 * 2 ** Math.min(this.fails++, 5), 60_000);
    clearTimeout(this.reopenTimer);
    this.reopenTimer = setTimeout(() => { if (gen === this.gen && this.want) void this.open(); }, (base + Math.random() * 1000) * this.scale);
  }
  /** O computador voltou da suspensão: a conexão antiga morreu, abre outra já. */
  async resumed() { if (!this.want) return; this.log('voltou da suspensão'); await this.closeSocket(); this.fails = 0; if (this.want) void this.open(); }

  waitOpen(ms) {
    if (this.phase === 'open' && this.sock) return Promise.resolve(true);
    return new Promise((res) => { const w = (v) => { clearTimeout(t); res(v); }; const t = setTimeout(() => { this.openWaiters.delete(w); res(false); }, ms * this.scale); this.openWaiters.add(w); });
  }

  // ---------- mensagens que chegam ----------
  onMessages(list) {
    const own = new Set([asPn(this.sock?.user?.id), this.sock?.user?.lid && jidNormalizedUser(this.sock.user.lid)]);
    for (const m of list) {
      const chat = jidNormalizedUser(m?.key?.remoteJid || '');
      if (!m?.key?.id || !isPerson(chat) || own.has(chat)) continue;
      if (!m.message || this.seen.has(m.key.id)) continue;
      const revoked = revokedId(m.message);
      if (revoked) {
        this.seen.set(m.key.id, 1);
        this.outbox.push({ kind: 'revoke', externalId: revoked, fromMe: !!m.key.fromMe });
        this.outTimer ??= setTimeout(() => { this.outTimer = null; const b = this.outbox; this.outbox = []; if (b.length) this.emit('events', b); }, 300);
        continue;
      }
      if (!describe(m.message)) continue;
      this.seen.set(m.key.id, 1);
      const sock = this.sock;
      // a ordem é por conversa: uma foto demorada não segura os outros clientes
      const prev = this.chains.get(chat) ?? Promise.resolve();
      const next = prev.then(() => this.deliver(m, sock)).catch(() => { this.log('mensagem com problema ignorada'); });
      this.chains.set(chat, next);
      void next.then(() => { if (this.chains.get(chat) === next) this.chains.delete(chat); });
    }
  }
  async deliver(m, sock) {
    const ev = await toEvent(m, {
      lidToPn: (lid) => sock?.signalRepository?.lidMapping?.getPNForLID(lid),
      download: (msg) => withTimeout(downloadMediaMessage(msg, 'buffer', {}, { logger: silentLogger(), reuploadRequest: sock.updateMediaMessage }), 30_000, 'foto'),
    });
    if (!ev) return;
    if (ev.noPhone) { this.noPhone++; this.log('mensagem sem telefone conhecido (' + this.noPhone + ')'); return; }
    this.remember(ev.from);
    this.outbox.push(ev);
    this.outTimer ??= setTimeout(() => { this.outTimer = null; const b = this.outbox; this.outbox = []; if (b.length) this.emit('events', b); }, 300);
  }
  remember(pn) { for (const v of variants(pn.split('@')[0])) this.known.set(v, pn); }

  async onHistory(h) {
    const lidToPn = (lid) => this.sock?.signalRepository?.lidMapping?.getPNForLID(lid);
    this.hist.at = Date.now();
    for (const c of h.chats ?? []) {
      const chat = jidNormalizedUser(c?.id || '');
      if (!isPerson(chat) || !(Number(c.unreadCount) > 0)) continue;
      this.hist.unread.set(chat, { chat, from: await phoneOf({ remoteJid: chat, remoteJidAlt: c.pnJid ?? c.phoneNumber }, lidToPn), count: Number(c.unreadCount) });
    }
    for (const m of h.messages ?? []) {
      const chat = jidNormalizedUser(m?.key?.remoteJid || '');
      const d = m?.key?.id && isPerson(chat) ? describe(m.message) : null;
      if (!d || this.hist.messages.length >= 6000) continue;
      this.hist.messages.push({ externalId: m.key.id, chat, key: { remoteJid: chat, remoteJidAlt: m.key.remoteJidAlt }, fromMe: !!m.key.fromMe, at: Number(m.messageTimestamp) * 1000, text: d.text.slice(0, 4000), kind: d.kind, pushName: !m.key.fromMe && m.pushName ? String(m.pushName).slice(0, 80) : undefined });
    }
    this.hist.at = Date.now();
  }

  // ---------- ordens do servidor ----------
  async jidFor(to) {
    const digits = String(to).replace(/\D/g, '');
    if (!/^\d{8,15}$/.test(digits)) throw new Error('número inválido');
    const hit = variants(digits).map((v) => this.known.get(v)).find(Boolean);
    if (hit) return hit;
    const list = await withTimeout(this.sock.onWhatsApp(digits), 20_000, 'o WhatsApp não respondeu');
    if (!list) throw new Error('o WhatsApp não respondeu');
    const r = list[0];
    if (!r?.exists) throw new Error('Este número não tem WhatsApp');
    const jid = asPn(r.jid) ?? `${digits}@s.whatsapp.net`;
    for (const v of variants(digits)) this.known.set(v, jid);
    return jid;
  }
  /** "digitando..." ou "gravando áudio..." pelo tempo que uma pessoa levaria (quem calcula é o servidor). */
  async presence(jid, kind, ms) {
    if (!(ms > 0)) return;
    try { await this.sock.presenceSubscribe(jid); } catch { /* sem presença */ }
    for (let left = Math.min(ms, 25_000); left > 0; left -= 8000) {
      try { await this.sock?.sendPresenceUpdate(kind, jid); } catch { /* caiu no meio */ }
      await this.wait(Math.min(left, 8000));
    }
    try { await this.sock?.sendPresenceUpdate('paused', jid); } catch { /* idem */ }
  }
  async send(jid, msg) {
    if (!(await this.waitOpen(20_000))) throw new Error('o WhatsApp está reconectando');
    const r = await withTimeout(this.sock.sendMessage(jid, msg), 75_000, 'o WhatsApp não confirmou o envio');
    const id = r?.key?.id;
    if (!id) throw new Error('o WhatsApp não confirmou o envio');
    this.seen.set(id, 1);
    if (r.message) try { this.vault.saveSent(id, Buffer.from(proto.Message.encode(r.message).finish()).toString('base64')); } catch { /* só serve para reenvio */ }
    return { externalId: id };
  }
  async run(cmd) {
    const a = cmd.args ?? {};
    if (!(await this.waitOpen(20_000))) throw new Error('o WhatsApp não está conectado neste computador');
    switch (cmd.type) {
      case 'send_text': {
        const jid = await this.jidFor(a.to);
        await this.presence(jid, 'composing', Number(a.typingMs) || 0);
        return this.send(jid, { text: String(a.text), linkPreview: null });
      }
      case 'send_image': {
        const jid = await this.jidFor(a.to);
        const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(String(a.media ?? ''));
        const image = Buffer.from(m ? m[2] : String(a.media ?? ''), 'base64');
        if (!image.length) throw new Error('imagem vazia');
        const thumb = typeof a.thumb === 'string' ? Buffer.from(a.thumb, 'base64') : null;
        return this.send(jid, { image, caption: a.caption || undefined, mimetype: m?.[1] ?? a.mime ?? 'image/jpeg', jpegThumbnail: thumb ?? null, ...(a.width > 0 && a.height > 0 ? { width: a.width, height: a.height } : {}) });
      }
      case 'send_audio': {
        const jid = await this.jidFor(a.to);
        const audio = Buffer.from(String(a.base64 ?? ''), 'base64');
        if (!audio.length) throw new Error('áudio vazio');
        await this.presence(jid, 'recording', Number(a.recordingMs) || 0);
        // mensagem de voz é sempre ogg/opus; outro formato vai como arquivo de áudio, que o celular também toca
        const ogg = audio.subarray(0, 4).toString('latin1') === 'OggS';
        return this.send(jid, { audio, ptt: ogg, mimetype: ogg ? 'audio/ogg; codecs=opus' : mimeOf(audio) });
      }
      case 'delete': {
        // "apagar para todos" de uma mensagem que a loja enviou
        const raw = String(a.remoteJid ?? '');
        const jid = raw.includes('@') ? jidNormalizedUser(raw) : await this.jidFor(raw);
        if (!isPerson(jid) || !a.id) throw new Error('mensagem inválida');
        await withTimeout(this.sock.sendMessage(jid, { delete: { remoteJid: jid, fromMe: true, id: String(a.id) } }), 30_000, 'o WhatsApp não confirmou');
        return {};
      }
      case 'send_media': {
        const jid = await this.jidFor(a.to);
        const data = Buffer.from(String(a.base64 ?? ''), 'base64');
        if (!data.length) throw new Error('arquivo vazio');
        const mimetype = String(a.mime || 'application/octet-stream');
        const caption = a.caption || undefined;
        if (a.kind === 'video') return this.send(jid, { video: data, caption, mimetype });
        if (a.kind === 'image') return this.send(jid, { image: data, caption, mimetype });
        return this.send(jid, { document: data, caption, mimetype, fileName: String(a.fileName || 'arquivo') });
      }
      case 'read': {
        const jid = jidNormalizedUser(String(a.remoteJid ?? ''));
        if (!isPerson(jid) || !a.messageId) throw new Error('mensagem inválida');
        await withTimeout(this.sock.readMessages([{ remoteJid: jid, id: String(a.messageId), fromMe: false }]), 15_000, 'sem resposta');
        return {};
      }
      case 'avatar': {
        const j = String(a.jid ?? '');
        const jid = j.includes('@') ? jidNormalizedUser(j) : `${j.replace(/\D/g, '')}@s.whatsapp.net`;
        const url = await withTimeout(this.sock.profilePictureUrl(jid, 'image', 10_000), 12_000, 'sem foto').catch(() => null);
        return url ? { url } : null; // quem baixa é o programa (só de domínios do WhatsApp)
      }
      case 'history': return this.history(Number(a.since) || 0, Math.min(Number(a.maxMessages) || 1000, 5000));
      default: throw new Error(`ordem desconhecida: ${String(cmd.type).slice(0, 40)}`);
    }
  }
  async command(cmd) {
    const id = String(cmd?.id ?? '');
    try { this.emit('result', { id, ok: true, data: await this.run(cmd) }); }
    catch (e) { this.emit('result', { id, ok: false, error: String(e?.message ?? e).slice(0, 300) }); }
  }
  /** Histórico: só existe logo depois de ler um QR (o WhatsApp manda uma vez). Sessão trazida do servidor não tem, e não precisa: o painel já tem as conversas. */
  async history(since, max) {
    if (Date.now() - this.hist.pairedAt < 180_000) {
      const end = Date.now() + 60_000 * this.scale;
      while (Date.now() < end && (!this.hist.at || Date.now() - this.hist.at < 6000 * this.scale)) await this.wait(500);
    }
    const lidToPn = (lid) => this.sock?.signalRepository?.lidMapping?.getPNForLID(lid);
    const pn = new Map(); const messages = [];
    for (const m of [...this.hist.messages].sort((a, b) => b.at - a.at)) {
      if (messages.length >= max) break;
      if (m.at < since) continue;
      if (!pn.has(m.chat) || (!pn.get(m.chat) && m.key.remoteJidAlt)) pn.set(m.chat, await phoneOf(m.key, lidToPn));
      const { key, ...rest } = m;
      messages.push({ ...rest, from: pn.get(m.chat) });
    }
    return { messages, unread: [...this.hist.unread.values()] };
  }

  // ---------- sessão ----------
  async importSession(s) {
    await this.disconnect('connecting');
    const r = importSession(this.vault, s);
    this.hist = { messages: [], unread: new Map(), at: 0, pairedAt: 0 };
    this.log('sessão recebida do servidor (' + r.keys + ' chaves)');
    this.setPhase('idle');
    return { number: r.number };
  }
  async exportSession() { await this.disconnect('idle'); return exportSession(this.vault); }
  async forget() { await this.disconnect('idle'); clearSession(this.vault); this.report(); }
  /** Sai também da lista "Aparelhos conectados" do celular. */
  async logout() {
    this.want = false;
    if (this.phase === 'open' && this.sock) { const s = this.sock; this.gen++; this.sock = null; try { await withTimeout(s.logout(), 10_000, 'sair'); } catch { /* sem conexão */ } }
    else await this.closeSocket();
    clearSession(this.vault);
    this.setPhase('idle');
  }
}

/** O QR como uma grade de 0 e 1: quem desenha é a tela do programa. */
function qrMatrix(text) { const m = QRCode.create(text, { errorCorrectionLevel: 'L' }).modules; return { size: m.size, bits: Array.from(m.data, (b) => (b ? 1 : 0)).join('') }; }

function mimeOf(b) {
  if (b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)) return 'audio/mpeg';
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') return 'audio/mp4';
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'audio/aac';
  return 'audio/mpeg';
}
function cache() { const m = new Lru(5000); return { get: (k) => m.get(k), set: (k, v) => { m.set(k, v); return true; }, del: (k) => m.delete(k), flushAll: () => m.clear() }; }

/** Versão atual do WhatsApp Web, guardada por 6 h (versão velha demais é recusada na conexão). */
function latestVersion() {
  let cached = null, at = 0;
  return async () => {
    if (cached && Date.now() - at < 6 * 3600_000) return cached;
    try {
      const r = await fetchLatestWaWebVersion({ signal: AbortSignal.timeout(8000) });
      if (r.isLatest) { cached = r.version; at = Date.now(); }
    } catch { /* usa a que vem com o motor */ }
    return cached;
  };
}
