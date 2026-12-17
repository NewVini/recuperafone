import type { WhatsAppGateway, WaMessageRef } from '../../ports';
import type { WhatsAppEvent, WhatsAppHistory, WhatsAppHistoryMessage } from '../../domain/events';
import { DomainError } from '../../domain/errors';

/**
 * Adaptador para a Evolution API v2 (open source, baseada em Baileys).
 * Endpoints: /instance/create, /instance/connect/{i}, /instance/connectionState/{i}, /message/sendText/{i},
 * /message/sendMedia/{i}, /instance/logout/{i}, /chat/findChats/{i}, /chat/findMessages/{i}. Autenticação pelo header `apikey`.
 */
export class EvolutionApiGateway implements WhatsAppGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly fetchImpl: typeof fetch = fetch, private readonly timeoutMs = 15_000) {}

  private async call<T>(method: string, path: string, body?: unknown, extraTimeoutMs = 0): Promise<T> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs + extraTimeoutMs);
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        method, signal: ctrl.signal,
        headers: { apikey: this.apiKey, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new DomainError('UPSTREAM', `Evolution API ${res.status}: ${data?.response?.message ?? data?.message ?? 'erro'}`);
      return data as T;
    } catch (e) {
      if (e instanceof DomainError) throw e;
      throw new DomainError('UPSTREAM', `Evolution API indisponível: ${(e as Error).message}`);
    } finally { clearTimeout(timer); }
  }

  async createInstance(name: string, webhookUrl: string, token?: string) {
    const webhook = { url: webhookUrl, byEvents: false, base64: true, events: EVOLUTION_EVENTS };
    let r: any;
    try {
      r = await this.call<any>('POST', '/instance/create', {
        instanceName: name, qrcode: true, integration: 'WHATSAPP-BAILEYS', ...(token ? { token } : {}),
        // ritmo humano: não fica "online" o tempo todo e não lê tudo automaticamente. O histórico completo é pedido
        // uma vez no pareamento (syncFullHistory: true) para que "Sincronizar conversas" traga mesmo as conversas que o chip já tinha.
        alwaysOnline: false, readMessages: false, readStatus: false, syncFullHistory: true, groupsIgnore: true, rejectCall: false,
        webhook,
      });
    } catch (e) {
      // instância já existe (ex.: clicou em conectar de novo): reaproveita, atualiza o webhook e pede um QR novo
      if (!(e instanceof DomainError) || !/Evolution API (403|409)/.test(e.message)) throw e;
      await this.call('POST', `/webhook/set/${encodeURIComponent(name)}`, { webhook: { enabled: true, ...webhook } }).catch(() => undefined);
      const list = await this.call<any[]>('GET', `/instance/fetchInstances?instanceName=${encodeURIComponent(name)}`).catch(() => []);
      const existing = Array.isArray(list) ? list.find((i: any) => (i.name ?? i.instance?.instanceName) === name) : null;
      const q = await this.getQr(name);
      return { instanceName: name, token: existing?.token ?? existing?.hash ?? null, qr: q.qr };
    }
    const hash: string | null = typeof r.hash === 'string' ? r.hash : r.hash?.apikey ?? token ?? null;
    return { instanceName: r.instance?.instanceName ?? name, token: hash, qr: r.qrcode?.base64 ?? null };
  }
  async getQr(name: string) {
    const r = await this.call<any>('GET', `/instance/connect/${encodeURIComponent(name)}`);
    return { qr: r.base64 ?? r.qrcode?.base64 ?? null, pairingCode: r.pairingCode ?? null };
  }
  async getStatus(name: string) {
    const r = await this.call<any>('GET', `/instance/connectionState/${encodeURIComponent(name)}`);
    const st = r.instance?.state ?? r.state;
    return st === 'open' ? 'open' : st === 'connecting' ? 'connecting' : 'close';
  }
  async sendText(name: string, to: string, text: string, opts: { typingMs?: number } = {}) {
    // `delay`: a Evolution mostra "digitando…" por esse tempo antes de entregar (a requisição só volta depois)
    const typingMs = Math.max(0, Math.round(opts.typingMs ?? 0));
    const r = await this.call<any>('POST', `/message/sendText/${encodeURIComponent(name)}`, { number: to.replace(/\D/g, ''), text, ...(typingMs ? { delay: typingMs } : {}) }, typingMs);
    return { externalId: r.key?.id ?? '' };
  }
  async markRead(name: string, remoteJid: string, messageId: string) {
    await this.call('POST', `/chat/markMessageAsRead/${encodeURIComponent(name)}`, { readMessages: [{ remoteJid, fromMe: false, id: messageId }] });
  }
  async sendImage(name: string, to: string, media: string, caption?: string, mime = 'image/jpeg') {
    const r = await this.call<any>('POST', `/message/sendMedia/${encodeURIComponent(name)}`, { number: to.replace(/\D/g, ''), mediatype: 'image', mimetype: mime, media, caption, fileName: mime === 'image/png' ? 'foto.png' : 'foto.jpg' }, 15_000);
    return { externalId: r.key?.id ?? '' };
  }
  /** Mensagem de voz: a Evolution converte para OGG/Opus e mostra "gravando áudio…" pelo tempo de `delay`. */
  async sendAudio(name: string, to: string, base64: string, opts: { recordingMs?: number } = {}) {
    const recordingMs = Math.max(0, Math.round(opts.recordingMs ?? 0));
    const r = await this.call<any>('POST', `/message/sendWhatsAppAudio/${encodeURIComponent(name)}`, { number: to.replace(/\D/g, ''), audio: base64, encoding: true, ...(recordingMs ? { delay: recordingMs } : {}) }, recordingMs + 15_000);
    return { externalId: r.key?.id ?? '' };
  }
  /** Mídia de uma mensagem guardada pela Evolution (ela baixa do WhatsApp e devolve em base64). */
  async downloadMedia(name: string, ref: WaMessageRef) {
    const r = await this.call<any>('POST', `/chat/getBase64FromMediaMessage/${encodeURIComponent(name)}`, { message: { key: { id: ref.id, remoteJid: ref.remoteJid, fromMe: ref.fromMe } }, convertToMp4: false }, 45_000);
    const base64 = typeof r?.base64 === 'string' ? r.base64.replace(/^data:[^,]+,/, '') : '';
    return base64 ? { base64, mimeType: String(r.mimetype ?? 'application/octet-stream') } : null;
  }
  async deleteForEveryone(name: string, ref: WaMessageRef) {
    await this.call('DELETE', `/chat/deleteMessageForEveryone/${encodeURIComponent(name)}`, { id: ref.id, remoteJid: ref.remoteJid, fromMe: ref.fromMe });
  }
  async sendMedia(name: string, to: string, m: { kind: 'video' | 'image' | 'document'; base64: string; mime: string; caption?: string; fileName?: string }) {
    const ext = m.mime.split('/')[1]?.split(';')[0] ?? 'bin';
    const r = await this.call<any>('POST', `/message/sendMedia/${encodeURIComponent(name)}`, { number: to.replace(/\D/g, ''), mediatype: m.kind, mimetype: m.mime, media: m.base64, caption: m.caption || undefined, fileName: m.fileName ?? `${m.kind === 'video' ? 'video' : m.kind === 'image' ? 'foto' : 'arquivo'}.${ext}` }, 90_000);
    return { externalId: r.key?.id ?? '' };
  }
  /** Garante que o webhook da instância recebe os eventos de que o sistema precisa (instâncias criadas antes de um evento novo). */
  async ensureWebhook(name: string, webhookUrl: string) {
    await this.call('POST', `/webhook/set/${encodeURIComponent(name)}`, { webhook: { enabled: true, url: webhookUrl, byEvents: false, base64: true, events: EVOLUTION_EVENTS } });
  }
  async disconnect(name: string) {
    // instância inexistente ou já desconectada na Evolution: para a loja, o resultado é o mesmo
    try { await this.call('DELETE', `/instance/logout/${encodeURIComponent(name)}`); }
    catch (e) { if (!(e instanceof DomainError) || !/Evolution API (400|404)/.test(e.message)) throw e; }
  }

  /** Normaliza o payload do webhook (MESSAGES_UPSERT, CONNECTION_UPDATE, QRCODE_UPDATED). */
  parseWebhook(raw: unknown): WhatsAppEvent[] {
    return parseEvolutionWebhook(raw);
  }
  /** Histórico que o WhatsApp entregou ao parear (a Evolution guarda no banco dela), do mais novo para o mais antigo. */
  async fetchHistory(name: string, opts: { since: number; maxMessages: number }): Promise<WhatsAppHistory> {
    const n = encodeURIComponent(name);
    const chats = await this.call<any>('POST', `/chat/findChats/${n}`, {}).catch(() => []);
    const records: any[] = [];
    for (let page = 1; ; page++) {
      const r = await this.call<any>('POST', `/chat/findMessages/${n}`, { page, offset: 100 }, 15_000);
      const recs: any[] = Array.isArray(r?.messages?.records) ? r.messages.records : [];
      records.push(...recs);
      const oldest = Math.min(...recs.map((x) => Number(x.messageTimestamp) * 1000));
      if (!recs.length || page >= Number(r?.messages?.pages ?? 1) || records.length >= opts.maxMessages || oldest < opts.since) break;
    }
    return parseEvolutionHistory(records.filter((x) => Number(x.messageTimestamp) * 1000 >= opts.since).slice(0, opts.maxMessages), Array.isArray(chats) ? chats : []);
  }
  /**
   * Foto de perfil: a Evolution devolve um link do CDN do WhatsApp que expira em poucos dias, então a imagem é baixada.
   * Só aceita imagem vinda do WhatsApp (ou da própria Evolution) e de até 512 KB.
   */
  async fetchProfilePicture(name: string, jid: string): Promise<{ mime: string; data: Uint8Array } | null> {
    const r = await this.call<any>('POST', `/chat/fetchProfilePictureUrl/${encodeURIComponent(name)}`, { number: jid });
    const raw = typeof r?.profilePictureUrl === 'string' ? r.profilePictureUrl : '';
    let url: URL;
    try { url = new URL(raw); } catch { return null; }
    const evo = new URL(this.baseUrl);
    const trusted = (url.protocol === 'https:' && (url.hostname === 'whatsapp.net' || url.hostname.endsWith('.whatsapp.net'))) || url.origin === evo.origin;
    if (!trusted) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(url.toString(), { signal: ctrl.signal });
      const mime = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(mime)) return null;
      const data = new Uint8Array(await res.arrayBuffer());
      return data.byteLength > 0 && data.byteLength <= 512 * 1024 ? { mime, data } : null;
    } catch { return null; } finally { clearTimeout(timer); }
  }
}

/** MESSAGES_DELETE: alguém apagou a mensagem para todos. */
export const EVOLUTION_EVENTS = ['MESSAGES_UPSERT', 'MESSAGES_DELETE', 'CONNECTION_UPDATE', 'QRCODE_UPDATED'];

/** Conteúdo de verdade da mensagem (sem os envelopes de temporária, visualização única e documento com legenda). */
export const unwrapWa = (raw: any): any => raw?.ephemeralMessage?.message ?? raw?.viewOnceMessage?.message ?? raw?.viewOnceMessageV2?.message ?? raw?.documentWithCaptionMessage?.message ?? raw ?? {};

/** Telefones de um vCard: o "waid" (número do WhatsApp) primeiro; só dígitos. */
export function vcardPhones(vcard: unknown): string[] {
  const out: string[] = [];
  for (const line of String(vcard ?? '').split(/\r?\n/)) {
    if (!/^(item\d+\.)?TEL/i.test(line)) continue;
    const waid = /waid=(\d{8,15})/i.exec(line)?.[1];
    const num = (line.split(':').slice(1).join(':') || '').replace(/\D/g, '');
    const p = waid ?? (num.length >= 8 && num.length <= 15 ? num : '');
    if (p && !out.includes(p)) out.push(p);
  }
  return out.slice(0, 5);
}
/** Cartões de contato (um ou vários) que vieram na mensagem. */
export function waContacts(raw: any): { name: string; phones: string[] }[] | undefined {
  const m = unwrapWa(raw);
  const list = m.contactMessage ? [m.contactMessage] : Array.isArray(m.contactsArrayMessage?.contacts) ? m.contactsArrayMessage.contacts : [];
  const out = list.slice(0, 10).map((c: any) => ({ name: String(c?.displayName ?? '').trim().slice(0, 80), phones: vcardPhones(c?.vcard) }))
    .filter((c: { name: string; phones: string[] }) => c.name || c.phones.length)
    .map((c: { name: string; phones: string[] }) => ({ name: c.name || 'Contato', phones: c.phones }));
  return out.length ? out : undefined;
}

const isPn = (j: unknown): j is string => typeof j === 'string' && j.endsWith('@s.whatsapp.net');
/** grupos, status, listas de transmissão, canais e a conta oficial do WhatsApp (0@) não são conversas com cliente */
const notACustomerChat = (jid: string) => !jid || /@(g\.us|broadcast|newsletter)$/.test(jid) || jid.startsWith('0@');

/**
 * Texto legível de uma mensagem do WhatsApp. `null` para o que não é conteúdo (reação, apagar/editar, troca de chaves…):
 * isso não pode virar mensagem vazia no painel nem disparar resposta da IA.
 */
export function describeWaMessage(raw: any): { text: string; kind: 'text' | 'image' } | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = unwrapWa(raw);
  const withCaption = (label: string, c?: unknown) => (typeof c === 'string' && c.trim() ? `${label} ${c.trim()}` : label);
  const text = m.conversation ?? m.extendedTextMessage?.text;
  if (typeof text === 'string' && text.trim()) return { text, kind: 'text' };
  if (m.imageMessage) return { text: withCaption('[Imagem]', m.imageMessage.caption), kind: 'image' };
  if (m.videoMessage || m.ptvMessage) return { text: withCaption('[Vídeo]', m.videoMessage?.caption), kind: 'text' };
  if (m.audioMessage) return { text: '[Áudio]', kind: 'text' }; // o webhook entrega o áudio à parte (ev.audio) para transcrever
  if (m.stickerMessage) return { text: '[Figurinha]', kind: 'text' };
  if (m.documentMessage) return { text: withCaption('[Documento]', m.documentMessage.caption ?? m.documentMessage.fileName), kind: 'text' };
  if (m.locationMessage || m.liveLocationMessage) return { text: '[Localização]', kind: 'text' };
  if (m.contactMessage || m.contactsArrayMessage) return { text: withCaption('[Contato]', m.contactMessage?.displayName ?? m.contactsArrayMessage?.displayName), kind: 'text' };
  const poll = m.pollCreationMessage ?? m.pollCreationMessageV2 ?? m.pollCreationMessageV3;
  if (poll) return { text: withCaption('[Enquete]', poll.name), kind: 'text' };
  const reply = m.buttonsResponseMessage?.selectedDisplayText ?? m.listResponseMessage?.title ?? m.templateButtonReplyMessage?.selectedDisplayText;
  if (typeof reply === 'string' && reply.trim()) return { text: reply, kind: 'text' };
  const body = m.interactiveMessage?.body?.text ?? m.buttonsMessage?.contentText ?? m.listMessage?.description ?? m.templateMessage?.hydratedTemplate?.hydratedContentText;
  if (m.interactiveMessage || m.buttonsMessage || m.listMessage || m.templateMessage) return { text: typeof body === 'string' && body.trim() ? body : '[Mensagem interativa]', kind: 'text' };
  return null;
}

/**
 * Converte o histórico guardado pela Evolution. Conversas "@lid" (número oculto) usam o telefone alternativo da
 * mensagem (`remoteJidAlt`/`senderPn`) ou de outra mensagem da mesma conversa; sem nenhum, `from` fica null.
 */
export function parseEvolutionHistory(records: any[], chats: any[]): WhatsAppHistory {
  const lidToPn = new Map<string, string>();
  for (const r of records) {
    const raw = String(r?.key?.remoteJid ?? '');
    const alt = [r?.key?.remoteJidAlt, r?.key?.senderPn].find(isPn);
    if (raw.endsWith('@lid') && alt) lidToPn.set(raw, alt);
  }
  const resolve = (raw: string) => (isPn(raw) ? raw : lidToPn.get(raw) ?? null);
  const messages: WhatsAppHistoryMessage[] = [];
  for (const r of records) {
    const k = r?.key ?? {};
    const chat = String(k.remoteJid ?? '');
    if (notACustomerChat(chat) || !k.id) continue;
    const desc = describeWaMessage(r.message);
    const at = Number(r.messageTimestamp) * 1000;
    if (!desc || !at) continue;
    // sem nome conhecido a Evolution põe os dígitos do id no pushName: isso não é nome de cliente
    const pushName = !k.fromMe && typeof r.pushName === 'string' && r.pushName.trim() && !/^[\d\s+()-]+$/.test(r.pushName) && r.pushName !== 'Você' ? r.pushName.trim() : undefined;
    messages.push({ externalId: String(k.id), chat, from: [k.remoteJidAlt, k.senderPn].find(isPn) ?? resolve(chat), fromMe: !!k.fromMe, at, text: desc.text.slice(0, 4000), kind: desc.kind, pushName });
  }
  const unread = chats
    .filter((c) => !notACustomerChat(String(c?.remoteJid ?? '')) && Number(c?.unreadCount) > 0)
    .map((c) => ({ chat: String(c.remoteJid), from: resolve(String(c.remoteJid)), count: Number(c.unreadCount) }));
  return { messages, unread };
}

export function parseEvolutionWebhook(raw: unknown): WhatsAppEvent[] {
  if (!raw || typeof raw !== 'object') return [];
  const b = raw as any;
  const ev = String(b.event ?? '').toUpperCase().replace(/\./g, '_');
  const instance = String(b.instance ?? b.data?.instance ?? '');
  if (ev === 'MESSAGES_UPSERT') {
    const items = Array.isArray(b.data) ? b.data : (Array.isArray(b.data?.messages) ? b.data.messages : [b.data]);
    return items.filter(Boolean).map((m: any): WhatsAppEvent | null => {
      const rawJid = String(m.key?.remoteJid ?? '');
      if (notACustomerChat(rawJid)) return null; // ignora grupos, status, listas e canais
      // contas novas do WhatsApp chegam como "<id>@lid" (identificador anônimo); o telefone vem em campo alternativo
      const jid = rawJid.endsWith('@lid') ? String(m.key?.remoteJidAlt ?? m.key?.senderPn ?? m.remoteJidAlt ?? '') : rawJid;
      const msg = m.message ?? {};
      const inner = unwrapWa(msg);
      // "apagar para todos" chega como protocolMessage do tipo REVOKE apontando para a mensagem original
      const proto = inner.protocolMessage;
      if (proto && (proto.type === 0 || proto.type === 'REVOKE') && proto.key?.id) return { kind: 'revoke', instance, externalId: String(proto.key.id), fromMe: !!m.key?.fromMe, from: jid || rawJid };
      if (!jid || !jid.endsWith('@s.whatsapp.net')) return null;
      const img = inner.imageMessage;
      const aud = inner.audioMessage;
      const vid = inner.videoMessage ?? inner.ptvMessage;
      const stk = inner.stickerMessage;
      const desc = describeWaMessage(msg);
      if (!desc && !img) return null; // reação, mensagem editada, troca de chaves: não é conteúdo
      const text = msg.conversation ?? msg.extendedTextMessage?.text ?? (desc && desc.kind === 'text' ? desc.text : undefined);
      const base64 = msg.base64 ?? img?.base64 ?? m.base64;
      return {
        kind: 'message', instance, externalId: String(m.key?.id ?? ''), from: jid, remoteJid: rawJid, pushName: m.pushName, fromMe: !!m.key?.fromMe,
        text: typeof text === 'string' ? text.slice(0, 4096) : undefined,
        image: img ? { mimeType: String(img.mimetype ?? 'image/jpeg'), caption: img.caption, base64: typeof base64 === 'string' ? base64 : undefined, url: img.url } : undefined,
        // mensagem de voz: com o webhook em base64, a Evolution manda o arquivo junto
        audio: aud ? { mimeType: String(aud.mimetype ?? 'audio/ogg; codecs=opus'), seconds: Number(aud.seconds) || undefined, ptt: !!aud.ptt, base64: typeof base64 === 'string' && base64.length <= 4_000_000 ? base64 : undefined } : undefined,
        video: vid ? { mimeType: String(vid.mimetype ?? 'video/mp4'), seconds: Number(vid.seconds) || undefined, caption: typeof vid.caption === 'string' ? vid.caption.slice(0, 1024) : undefined } : undefined,
        contacts: waContacts(msg),
        sticker: stk ? { mimeType: String(stk.mimetype ?? 'image/webp'), animated: !!stk.isAnimated, base64: typeof base64 === 'string' && base64.length <= 1_400_000 ? base64 : undefined } : undefined,
        at: Number(m.messageTimestamp ?? 0) * 1000 || Date.now(),
      };
    }).filter((x: WhatsAppEvent | null): x is WhatsAppEvent => !!x && !!(x as any).externalId);
  }
  if (ev === 'MESSAGES_DELETE') {
    // a Evolution manda a chave da mensagem apagada (às vezes dentro de "key")
    const items = Array.isArray(b.data) ? b.data : [b.data];
    return items.map((x: any) => x?.key ?? x).filter((k: any) => k && k.id && !notACustomerChat(String(k.remoteJid ?? '')))
      .map((k: any): WhatsAppEvent => ({ kind: 'revoke', instance, externalId: String(k.id), fromMe: !!k.fromMe, from: String(k.remoteJidAlt ?? k.remoteJid ?? '') }));
  }
  if (ev === 'CONNECTION_UPDATE') {
    const st = b.data?.state;
    return [{ kind: 'connection', instance, state: st === 'open' ? 'open' : st === 'connecting' ? 'connecting' : 'close', number: b.data?.wuid ?? b.sender }];
  }
  if (ev === 'QRCODE_UPDATED') return [{ kind: 'qr', instance, qr: String(b.data?.qrcode?.base64 ?? b.data?.qrcode ?? '') }];
  return [];
}
