// Recuperafone Conector — roda dentro do WhatsApp Web (mundo da página), usando a wa-js (window.WPP).
// Executa as ordens do Recuperafone (digitar e enviar, gravar e enviar áudio, foto, marcar como lida, histórico,
// foto de perfil) e entrega as mensagens que chegam. A conexão com o WhatsApp é a do próprio WhatsApp Web: o IP é o
// da internet da loja. Conversa com a extensão (wa-content.js) por window.postMessage.
(() => {
  if (window.__rfBridge) return;
  window.__rfBridge = true;
  const SRC = 'rf-bridge';
  const VERSION = '1.0.1';
  const post = (type, payload) => window.postMessage({ source: SRC, dir: 'out', type, payload }, window.location.origin);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jidOf = (w) => (w && (w._serialized || (typeof w === 'string' ? w : ''))) || '';
  const isUser = (jid) => /@(c\.us|lid)$/.test(jid);

  // ---------- quem é a conversa (telefone) ----------
  const pnCache = new Map();
  async function phoneJid(jid) {
    if (jid.endsWith('@c.us')) return jid.replace('@c.us', '@s.whatsapp.net');
    if (!jid.endsWith('@lid')) return null;
    if (pnCache.has(jid)) return pnCache.get(jid);
    let pn = null;
    try {
      const e = await window.WPP.contact.getPnLidEntry(jid);
      const s = e && e.phoneNumber && e.phoneNumber._serialized;
      if (s && s.endsWith('@c.us')) pn = s.replace('@c.us', '@s.whatsapp.net');
    } catch { /* contato sem telefone conhecido */ }
    pnCache.set(jid, pn);
    return pn;
  }

  // ---------- mensagem do WhatsApp Web → texto legível (mesmas regras do servidor) ----------
  const SKIP = new Set(['revoked', 'e2e_notification', 'notification_template', 'gp2', 'protocol', 'ciphertext', 'reaction', 'call_log', 'notification', 'broadcast_notification', 'pinned_message', 'keep_in_chat', 'newsletter_notification', 'debug']);
  function describe(m) {
    const cap = (label, c) => (typeof c === 'string' && c.trim() ? `${label} ${c.trim()}` : label);
    switch (m.type) {
      case 'chat': return typeof m.body === 'string' && m.body.trim() ? { text: m.body, kind: 'text' } : null;
      case 'image': return { text: cap('[Imagem]', m.caption), kind: 'image' };
      case 'video': return { text: cap('[Vídeo]', m.caption), kind: 'text' };
      case 'ptt': case 'audio': return { text: '[Áudio]', kind: 'text' };
      case 'sticker': return { text: '[Figurinha]', kind: 'text' };
      case 'document': return { text: cap('[Documento]', m.caption || m.filename), kind: 'text' };
      case 'location': return { text: '[Localização]', kind: 'text' };
      case 'vcard': case 'multi_vcard': return { text: cap('[Contato]', m.vcardFormattedName), kind: 'text' };
      case 'poll_creation': return { text: cap('[Enquete]', m.pollName), kind: 'text' };
      default:
        if (SKIP.has(m.type)) return null;
        return typeof m.body === 'string' && m.body.trim() && m.body.length < 4096 && !/^[A-Za-z0-9+/=]{200,}$/.test(m.body) ? { text: m.body, kind: 'text' } : null;
    }
  }
  const idInfo = (m) => {
    const id = m.id;
    if (id && typeof id === 'object') return { short: String(id.id || ''), ser: jidOf(id) || String(id._serialized || ''), fromMe: !!id.fromMe, remote: jidOf(id.remote) };
    const s = String(id || ''); const p = s.split('_');
    return { short: p[p.length - 1], ser: s, fromMe: p[0] === 'true', remote: p[1] || '' };
  };
  const blobToB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });

  async function toEvent(m, withMedia) {
    if (!m || m.isStatusV3 || m.broadcast) return null;
    const info = idInfo(m);
    const chat = info.remote || jidOf(info.fromMe ? m.to : m.from);
    if (!isUser(chat) || !info.short) return null;
    const d = describe(m);
    if (!d) return null;
    const from = await phoneJid(chat);
    if (!from) return null;
    const ev = { kind: 'message', externalId: info.short, from, remoteJid: chat, fromMe: info.fromMe, at: (Number(m.t) || Math.floor(Date.now() / 1000)) * 1000, pushName: m.notifyName || undefined };
    if (m.type === 'image') {
      ev.image = { mimeType: m.mimetype || 'image/jpeg', caption: m.caption || undefined };
      // a foto que o cliente mandou vai junto (a IA lê o que está nela); fotos enormes ficam só com a legenda
      if (withMedia && !info.fromMe) {
        try { const blob = await window.WPP.chat.downloadMedia(info.ser); if (blob && blob.size <= 4_500_000) ev.image.base64 = await blobToB64(blob); } catch { /* sem a imagem */ }
      }
    } else {
      ev.text = d.text;
      if (m.type === 'ptt' || m.type === 'audio') {
        // mensagem de voz vai junto: o servidor transcreve e a IA responde ao que foi falado
        ev.audio = { mimeType: m.mimetype || 'audio/ogg; codecs=opus', seconds: Number(m.duration) || undefined, ptt: m.type === 'ptt' };
        if (withMedia && !info.fromMe) {
          try { const blob = await window.WPP.chat.downloadMedia(info.ser); if (blob && blob.size <= 2_000_000) ev.audio.base64 = await blobToB64(blob); } catch { /* segue como [Áudio] */ }
        }
      }
    }
    return ev;
  }

  // mensagens saem em lotes pequenos (a cada 400 ms), na ordem em que chegaram
  let outbox = []; let flushing = null;
  function enqueue(m) {
    outbox.push(m);
    if (!flushing) flushing = setTimeout(async () => {
      const batch = outbox; outbox = []; flushing = null;
      const events = [];
      for (const x of batch) { try { const e = await toEvent(x, true); if (e) events.push(e); } catch { /* ignora a mensagem com problema */ } }
      if (events.length) post('events', events);
    }, 400);
  }

  // ---------- ordens do Recuperafone ----------
  const widCache = new Map();
  async function chatFor(to) {
    const digits = String(to).replace(/\D/g, '');
    if (widCache.has(digits)) return widCache.get(digits);
    let id = `${digits}@c.us`;
    // o WhatsApp corrige o número (ex.: celular sem o 9º dígito) e diz se ele tem WhatsApp
    try { const r = await window.WPP.contact.queryExists(id); if (r && r.wid) id = jidOf(r.wid); else if (r === null) throw new Error('Este número não tem WhatsApp'); } catch (e) { if (String(e && e.message).includes('não tem')) throw e; }
    widCache.set(digits, id);
    return id;
  }
  const shortId = (r) => { const s = String((r && (typeof r.id === 'string' ? r.id : r.id && r.id._serialized)) || ''); const p = s.split('_'); return p[p.length - 1] || s; };
  const toChat = (jid) => (String(jid).endsWith('@s.whatsapp.net') ? String(jid).replace('@s.whatsapp.net', '@c.us') : String(jid));

  async function history({ since, maxMessages }) {
    const chats = await window.WPP.chat.list({ onlyUsers: true, count: 80 });
    const messages = []; const unread = [];
    for (const c of chats) {
      const jid = jidOf(c.id);
      if (!isUser(jid)) continue;
      const from = await phoneJid(jid);
      if (c.unreadCount > 0) unread.push({ chat: jid, from, count: c.unreadCount });
      if ((Number(c.t) || 0) * 1000 < since) continue;
      let msgs = [];
      try { msgs = await window.WPP.chat.getMessages(jid, { count: 40 }); } catch { /* conversa sem mensagens carregadas */ }
      for (const m of msgs) {
        if (messages.length >= maxMessages) break;
        if ((Number(m.t) || 0) * 1000 < since) continue;
        const d = describe(m);
        if (!d) continue;
        const info = idInfo(m);
        messages.push({ externalId: info.short, chat: jid, from, fromMe: info.fromMe, at: Number(m.t) * 1000, text: d.text.slice(0, 4000), kind: d.kind, pushName: m.notifyName || undefined });
      }
      if (messages.length >= maxMessages) break;
    }
    return { messages, unread };
  }

  async function run(cmd) {
    const a = cmd.args || {};
    const W = window.WPP;
    switch (cmd.type) {
      case 'send_text': {
        const chat = await chatFor(a.to);
        // "digitando…" pelo tempo que uma pessoa levaria (o servidor calcula pelo tamanho do texto)
        if (a.typingMs > 0) { await W.chat.markIsComposing(chat, a.typingMs).catch(() => {}); await sleep(a.typingMs); }
        const r = await W.chat.sendTextMessage(chat, String(a.text), { createChat: true });
        return { externalId: shortId(r) };
      }
      case 'send_image': {
        const chat = await chatFor(a.to);
        const media = String(a.media || '');
        const content = media.startsWith('data:') ? media : `data:${a.mime || 'image/jpeg'};base64,${media}`;
        const r = await W.chat.sendFileMessage(chat, content, { type: 'image', caption: a.caption || undefined, createChat: true });
        return { externalId: shortId(r) };
      }
      case 'send_audio': {
        const chat = await chatFor(a.to);
        if (a.recordingMs > 0) { await W.chat.markIsRecording(chat, a.recordingMs).catch(() => {}); await sleep(a.recordingMs); }
        const r = await W.chat.sendFileMessage(chat, `data:audio/ogg;base64,${a.base64}`, { type: 'audio', isPtt: true, mimetype: 'audio/ogg; codecs=opus', createChat: true });
        return { externalId: shortId(r) };
      }
      case 'read': { await W.chat.markIsRead(toChat(a.remoteJid)); return {}; }
      case 'avatar': {
        const jid = String(a.jid || '');
        const url = await W.contact.getProfilePictureUrl(jid.includes('@') ? toChat(jid) : `${jid.replace(/\D/g, '')}@c.us`, false).catch(() => null);
        return url ? { url } : null; // a extensão baixa a imagem (a página não pode, por CORS)
      }
      case 'history': return history({ since: Number(a.since) || 0, maxMessages: Math.min(Number(a.maxMessages) || 1000, 5000) });
      default: throw new Error(`ordem desconhecida: ${cmd.type}`);
    }
  }

  window.addEventListener('message', async (e) => {
    if (e.source !== window || !e.data || e.data.source !== SRC || e.data.dir !== 'in' || e.data.type !== 'command') return;
    const cmd = e.data.cmd || {};
    try { post('result', { id: cmd.id, ok: true, data: await run(cmd) }); }
    catch (err) { post('result', { id: cmd.id, ok: false, error: String((err && err.message) || err).slice(0, 300) }); }
  });

  // ---------- estado do WhatsApp Web ----------
  function state() {
    const W = window.WPP;
    let waState = 'loading', number = null;
    try {
      if (!W.conn.isAuthenticated()) waState = 'qr';
      else if (W.conn.isMainReady()) {
        waState = 'connected';
        const me = W.conn.getMyUserId();
        number = me ? String(me.user || jidOf(me).split('@')[0]).replace(/\D/g, '') || null : null;
      }
    } catch { /* ainda carregando */ }
    return { waState, number, version: VERSION };
  }

  // o que chegou com a aba fechada: o servidor decide (mensagens velhas só aparecem no painel, sem resposta)
  async function backlog() {
    try {
      const chats = await window.WPP.chat.list({ onlyUsers: true, onlyWithUnreadMessage: true, count: 30 });
      for (const c of chats) {
        const msgs = await window.WPP.chat.getMessages(jidOf(c.id), { count: Math.min(Math.max(c.unreadCount, 1), 20) }).catch(() => []);
        for (const m of msgs) if (!idInfo(m).fromMe) enqueue(m);
      }
    } catch { /* sem conversas não lidas */ }
  }

  (async () => {
    while (!(window.WPP && window.WPP.isReady)) await sleep(500);
    const W = window.WPP;
    let last = '';
    const report = () => { const s = state(); const k = JSON.stringify(s); if (k !== last) { last = k; post('state', s); } };
    report();
    W.on('conn.authenticated', report);
    W.on('conn.main_ready', () => { report(); void backlog(); });
    W.on('conn.logout', report);
    W.on('conn.require_auth', report);
    W.on('chat.new_message', (m) => { if (m && m.isNewMsg !== false) enqueue(m); });
    // a ponte (wa-content.js) pede o estado quando sobe; e um sinal de vida a cada 20 s
    window.addEventListener('message', (e) => { if (e.source === window && e.data && e.data.source === SRC && e.data.dir === 'in' && e.data.type === 'state?') { last = ''; report(); } });
    setInterval(() => { last = ''; report(); }, 20_000);
    try { if (W.conn.isMainReady()) void backlog(); } catch { /* ainda carregando */ }
  })();
})();
