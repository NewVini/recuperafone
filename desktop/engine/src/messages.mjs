// Mensagem do WhatsApp → evento do Recuperafone, com as mesmas regras de texto que o servidor usa.
import { jidNormalizedUser } from 'baileys';

const str = (v) => typeof v === 'string' && v.trim() !== '';
const cap = (label, c) => (str(c) ? `${label} ${c.trim()}` : label);

/** Conversa com uma pessoa (nada de grupos, status, listas, canais nem a conta oficial do WhatsApp). */
export const isPerson = (jid) => typeof jid === 'string' && /@(s\.whatsapp\.net|lid)$/.test(jid) && !jid.startsWith('0@');

export function content(raw) {
  let m = raw;
  for (let i = 0; i < 5 && m; i++) {
    const inner = m.ephemeralMessage?.message || m.viewOnceMessage?.message || m.viewOnceMessageV2?.message || m.viewOnceMessageV2Extension?.message || m.documentWithCaptionMessage?.message || m.deviceSentMessage?.message;
    if (!inner) break;
    m = inner;
  }
  return m || null;
}

export function describe(raw) {
  const m = content(raw);
  if (!m) return null;
  const text = str(m.conversation) ? m.conversation : m.extendedTextMessage?.text;
  if (str(text)) return { text, kind: 'text' };
  if (m.imageMessage) return { text: cap('[Imagem]', m.imageMessage.caption), kind: 'image' };
  if (m.videoMessage || m.ptvMessage) return { text: cap('[Vídeo]', m.videoMessage?.caption), kind: 'text' };
  if (m.audioMessage) return { text: '[Áudio]', kind: 'text' };
  if (m.stickerMessage) return { text: '[Figurinha]', kind: 'text' };
  if (m.documentMessage) return { text: cap('[Documento]', m.documentMessage.caption || m.documentMessage.fileName), kind: 'text' };
  if (m.locationMessage || m.liveLocationMessage) return { text: '[Localização]', kind: 'text' };
  if (m.contactMessage || m.contactsArrayMessage) return { text: cap('[Contato]', m.contactMessage?.displayName || m.contactsArrayMessage?.displayName), kind: 'text' };
  const poll = m.pollCreationMessage || m.pollCreationMessageV2 || m.pollCreationMessageV3;
  if (poll) return { text: cap('[Enquete]', poll.name), kind: 'text' };
  const reply = m.buttonsResponseMessage?.selectedDisplayText || m.listResponseMessage?.title || m.templateButtonReplyMessage?.selectedDisplayText;
  if (str(reply)) return { text: reply, kind: 'text' };
  if (m.interactiveMessage || m.buttonsMessage || m.listMessage || m.templateMessage) {
    const body = m.interactiveMessage?.body?.text || m.buttonsMessage?.contentText || m.listMessage?.description || m.templateMessage?.hydratedTemplate?.hydratedContentText;
    return { text: str(body) ? body : '[Mensagem interativa]', kind: 'text' };
  }
  return null;
}

/** Telefones de um vCard: o "waid" (número do WhatsApp) primeiro; só dígitos. */
export function vcardPhones(vcard) {
  const out = [];
  for (const line of String(vcard ?? '').split(/\r?\n/)) {
    if (!/^(item\d+\.)?TEL/i.test(line)) continue;
    const waid = /waid=(\d{8,15})/i.exec(line)?.[1];
    const num = (line.split(':').slice(1).join(':') || '').replace(/\D/g, '');
    const p = waid ?? (num.length >= 8 && num.length <= 15 ? num : '');
    if (p && !out.includes(p)) out.push(p);
  }
  return out.slice(0, 5);
}
/** Cartões de contato (um ou vários) da mensagem. */
export function waContacts(raw) {
  const m = content(raw);
  const list = m?.contactMessage ? [m.contactMessage] : Array.isArray(m?.contactsArrayMessage?.contacts) ? m.contactsArrayMessage.contacts : [];
  const out = list.slice(0, 10).map((c) => ({ name: String(c?.displayName ?? '').trim().slice(0, 80) || 'Contato', phones: vcardPhones(c?.vcard) })).filter((c) => c.phones.length || c.name !== 'Contato');
  return out.length ? out : undefined;
}
/** "Apagar para todos": id da mensagem apagada, ou null. */
export function revokedId(raw) {
  const p = content(raw)?.protocolMessage;
  return p && (p.type === 0 || p.type === 'REVOKE') && p.key?.id ? String(p.key.id) : null;
}

const PN = /^\d{8,15}@s\.whatsapp\.net$/;
export const asPn = (jid) => { const j = jid ? jidNormalizedUser(jid) : ''; return PN.test(j) ? j : null; };

/** Telefone da conversa; nas de número oculto (@lid) vem do campo alternativo ou do mapa guardado. */
export async function phoneOf(key, lidToPn) {
  const jid = jidNormalizedUser(key.remoteJid || '');
  if (asPn(jid)) return jid;
  if (!jid.endsWith('@lid')) return null;
  const alt = asPn(key.remoteJidAlt);
  if (alt) return alt;
  try { return asPn(await lidToPn(jid)); } catch { return null; }
}

/** 2,9 MB de foto viram quase 4 MB em base64, o limite do servidor: acima disso a mensagem segue só com a legenda. */
export const MAX_PHOTO = 2_900_000;
/** mensagem de voz vai junto para o servidor transcrever (a IA "ouve"); áudio maior segue só como [Áudio] */
export const MAX_AUDIO = 2_000_000;

export async function toEvent(msg, { lidToPn, download }) {
  const key = msg?.key;
  if (!key?.id || !isPerson(jidNormalizedUser(key.remoteJid || '')) || msg.broadcast) return null;
  const d = describe(msg.message);
  if (!d) return null;
  const from = await phoneOf(key, lidToPn);
  if (!from) return { noPhone: true };
  const at = Number(msg.messageTimestamp) * 1000 || Date.now();
  const ev = { kind: 'message', externalId: key.id, from, remoteJid: jidNormalizedUser(key.remoteJid), fromMe: !!key.fromMe, at, pushName: !key.fromMe && str(msg.pushName) ? msg.pushName : undefined };
  if (d.kind !== 'image') {
    ev.text = d.text;
    const au = content(msg.message)?.audioMessage;
    if (au) {
      ev.audio = { mimeType: /^audio\/[\w.+-]+/.test(au.mimetype || '') ? au.mimetype : 'audio/ogg; codecs=opus', seconds: Number(au.seconds) || undefined, ptt: !!au.ptt };
      // também o áudio gravado no celular da loja: aparece no painel para ouvir
      if (Number(au.fileLength || 0) <= MAX_AUDIO) {
        try { const b = await download(msg); if (b?.length && b.length <= MAX_AUDIO) ev.audio.base64 = b.toString('base64'); } catch { /* segue como [Áudio] */ }
      }
    }
    // figurinha: vai junto para aparecer na conversa (webp pequeno)
    const st = content(msg.message)?.stickerMessage;
    if (st) {
      ev.sticker = { mimeType: /^image\/[\w.+-]+$/.test(st.mimetype || '') ? st.mimetype : 'image/webp', animated: !!st.isAnimated };
      if (Number(st.fileLength || 0) <= 1_000_000) {
        try { const b = await download(msg); if (b?.length && b.length <= 1_000_000) ev.sticker.base64 = b.toString('base64'); } catch { /* segue como [Figurinha] */ }
      }
    }
    const contacts = waContacts(msg.message);
    if (contacts) ev.contacts = contacts;
    return ev;
  }
  const im = content(msg.message).imageMessage;
  ev.image = { mimeType: /^image\/[\w.+-]+$/.test(im.mimetype || '') ? im.mimetype : 'image/jpeg', caption: str(im.caption) ? im.caption : undefined };
  if (!key.fromMe && Number(im.fileLength || 0) <= MAX_PHOTO) {
    try { const b = await download(msg); if (b?.length && b.length <= MAX_PHOTO) ev.image.base64 = b.toString('base64'); } catch { /* segue só com a legenda */ }
  }
  return ev;
}
