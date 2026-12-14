import type { WhatsAppGateway, BrowserBridge, BridgeCommand, BridgeHello, Logger, WaMessageRef } from '../../ports';
type MediaOut = { kind: 'video' | 'image' | 'document'; base64: string; mime: string; caption?: string; fileName?: string };
import type { WhatsAppEvent, WhatsAppHistory } from '../../domain/events';
import { DomainError } from '../../domain/errors';

/**
 * WhatsApp rodando no navegador da loja (extensão "Recuperafone Conector" dentro do WhatsApp Web).
 *
 * Com centenas de lojas, todas as sessões saindo do IP do nosso servidor é o caminho mais curto para o WhatsApp
 * bloquear todo mundo. No modo navegador, a conexão com o WhatsApp é a do próprio WhatsApp Web da loja (IP da
 * internet dela); o servidor continua decidindo tudo (IA, filas, follow-ups, ritmo humano) e só manda ordens:
 *   extensão  ── GET /bridge/commands (long-poll) ──▶ servidor   (pega as ordens: digitar, enviar, ler, histórico…)
 *   extensão  ── POST /bridge/results ─────────────▶ servidor   (resultado de cada ordem, com o id da mensagem)
 *   extensão  ── POST /bridge/events ──────────────▶ servidor   (mensagens recebidas/enviadas no WhatsApp Web)
 * O hub fica em memória: com mais de um processo, a extensão precisa cair sempre no mesmo (sticky) ou o hub vai
 * para um Redis — a interface `BrowserBridge` não muda.
 */

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> };
interface Conn {
  queue: BridgeCommand[];
  waiter: ((cmds: BridgeCommand[]) => void) | null;
  pending: Map<string, Pending>;
  lastSeen: number;
  hello: BridgeHello | null;
  online: boolean;
}

export const BRIDGE_OFFLINE_MS = 45_000;

export class BridgeOfflineError extends DomainError {
  constructor() { super('UPSTREAM', 'WhatsApp da loja desconectado: abra o Recuperafone no computador da loja'); }
}

export class BridgeHub implements BrowserBridge {
  private conns = new Map<string, Conn>();
  private seq = 0;
  private sweeper: ReturnType<typeof setInterval> | null = null;
  /** chamado quando a extensão de uma instância fica online/offline ou muda o estado do WhatsApp Web */
  onPresence: ((instanceName: string) => void) | null = null;

  constructor(private readonly opts: { now?: () => number; offlineMs?: number; logger?: Logger } = {}) {}

  private now() { return (this.opts.now ?? Date.now)(); }
  private conn(name: string): Conn {
    let c = this.conns.get(name);
    if (!c) { c = { queue: [], waiter: null, pending: new Map(), lastSeen: 0, hello: null, online: false }; this.conns.set(name, c); }
    return c;
  }
  private seen(name: string) {
    const c = this.conn(name);
    c.lastSeen = this.now();
    if (!c.online) { c.online = true; this.onPresence?.(name); }
    this.startSweeper();
  }
  /** Sem contato há mais de 45 s (aba fechada, computador desligado): offline, e as ordens pendentes falham. */
  sweep() {
    const limit = this.now() - (this.opts.offlineMs ?? BRIDGE_OFFLINE_MS);
    for (const [name, c] of this.conns) {
      if (!c.online || c.lastSeen >= limit) continue;
      c.online = false;
      for (const [, p] of c.pending) { clearTimeout(p.timer); p.reject(new BridgeOfflineError()); }
      c.pending.clear(); c.queue = [];
      this.onPresence?.(name);
    }
  }
  private startSweeper() {
    if (this.sweeper) return;
    this.sweeper = setInterval(() => this.sweep(), 5_000);
    (this.sweeper as any).unref?.();
  }
  stop() { if (this.sweeper) clearInterval(this.sweeper); this.sweeper = null; for (const c of this.conns.values()) c.waiter?.([]); }

  hello(name: string, info: BridgeHello) {
    const c = this.conn(name);
    const changed = c.hello?.waState !== info.waState || c.hello?.number !== info.number;
    c.hello = info;
    const wasOnline = c.online;
    this.seen(name);
    if (wasOnline && changed) this.onPresence?.(name);
  }
  isOnline(name: string) { const c = this.conns.get(name); return !!c?.online && c.lastSeen >= this.now() - (this.opts.offlineMs ?? BRIDGE_OFFLINE_MS); }
  info(name: string) { const c = this.conns.get(name); return { online: this.isOnline(name), lastSeen: c?.lastSeen || null, hello: c?.hello ?? null }; }

  /** Long-poll da extensão: devolve as ordens na fila ou espera até `waitMs` por uma nova. */
  poll(name: string, waitMs: number): Promise<BridgeCommand[]> {
    const c = this.conn(name);
    this.seen(name);
    if (c.queue.length) { const out = c.queue; c.queue = []; return Promise.resolve(out); }
    c.waiter?.([]); // só um long-poll por instância (outra aba do WhatsApp Web assume)
    return new Promise((resolve) => {
      const t = setTimeout(() => { if (c.waiter === done) c.waiter = null; resolve([]); }, Math.max(0, waitMs));
      const done = (cmds: BridgeCommand[]) => { clearTimeout(t); if (c.waiter === done) c.waiter = null; resolve(cmds); };
      c.waiter = done;
    });
  }

  results(name: string, list: { id: string; ok: boolean; data?: any; error?: string }[]) {
    const c = this.conn(name);
    this.seen(name);
    for (const r of list) {
      const p = c.pending.get(r.id);
      if (!p) continue;
      c.pending.delete(r.id); clearTimeout(p.timer);
      if (r.ok) p.resolve(r.data ?? {}); else p.reject(new DomainError('UPSTREAM', `WhatsApp da loja: ${String(r.error ?? 'falhou').slice(0, 200)}`));
    }
  }

  /** Manda uma ordem para a extensão e espera o resultado (falha na hora se ela estiver offline). */
  command<T = any>(name: string, type: BridgeCommand['type'], args: Record<string, unknown>, timeoutMs: number): Promise<T> {
    if (!this.isOnline(name)) return Promise.reject(new BridgeOfflineError());
    const c = this.conn(name);
    const id = `cmd_${(++this.seq).toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => { c.pending.delete(id); reject(new DomainError('UPSTREAM', 'O WhatsApp da loja não respondeu a tempo')); }, timeoutMs);
      c.pending.set(id, { resolve, reject, timer });
      const cmd: BridgeCommand = { id, type, args };
      if (c.waiter) c.waiter([cmd]); else c.queue.push(cmd);
    });
  }
}

const digits = (e164: string) => e164.replace(/\D/g, '');
const PN = /^\d{8,15}@s\.whatsapp\.net$/;

/** Mesmo contrato do gateway da Evolution, executado pela extensão no WhatsApp Web da loja. */
export class BrowserBridgeGateway implements WhatsAppGateway {
  constructor(private readonly hub: BridgeHub) {}

  // no modo navegador não há instância nem QR no servidor: o QR é o do próprio WhatsApp Web, na aba da loja
  async createInstance(name: string) { return { instanceName: name, token: null, qr: null }; }
  async getQr() { return { qr: null, pairingCode: null }; }
  async getStatus(name: string): Promise<'open' | 'close' | 'connecting'> {
    const i = this.hub.info(name);
    if (!i.online) return 'close';
    return i.hello?.waState === 'connected' ? 'open' : 'connecting';
  }
  async disconnect() { /* não desloga o WhatsApp Web da loja: só deixa de usar a extensão */ }

  async sendText(name: string, toE164: string, text: string, opts?: { typingMs?: number }) {
    const typingMs = Math.min(opts?.typingMs ?? 0, 20_000);
    const r = await this.hub.command<{ externalId: string }>(name, 'send_text', { to: digits(toE164), text, typingMs }, typingMs + 45_000);
    return { externalId: String(r.externalId ?? '') };
  }
  async markRead(name: string, remoteJid: string, messageId: string) {
    await this.hub.command(name, 'read', { remoteJid, messageId }, 20_000);
  }
  async sendImage(name: string, toE164: string, imageUrlOrBase64: string, caption?: string, mime?: string) {
    const r = await this.hub.command<{ externalId: string }>(name, 'send_image', { to: digits(toE164), media: imageUrlOrBase64, caption: caption ?? '', mime: mime ?? 'image/jpeg' }, 90_000);
    return { externalId: String(r.externalId ?? '') };
  }
  async sendAudio(name: string, toE164: string, base64: string, opts?: { recordingMs?: number }) {
    const recordingMs = Math.min(opts?.recordingMs ?? 0, 20_000);
    const r = await this.hub.command<{ externalId: string }>(name, 'send_audio', { to: digits(toE164), base64, mime: 'audio/ogg; codecs=opus', recordingMs }, recordingMs + 60_000);
    return { externalId: String(r.externalId ?? '') };
  }
  /** programa do Windows 2.2+: apaga para todos e envia vídeo/documento (versões antigas respondem "ordem desconhecida") */
  async deleteForEveryone(name: string, ref: WaMessageRef) {
    await this.hub.command(name, 'delete', { id: ref.id, remoteJid: ref.remoteJid, fromMe: ref.fromMe }, 30_000);
  }
  async sendMedia(name: string, toE164: string, m: MediaOut) {
    const r = await this.hub.command<{ externalId: string }>(name, 'send_media', { to: digits(toE164), kind: m.kind, base64: m.base64, mime: m.mime, caption: m.caption ?? '', fileName: m.fileName ?? '' }, 180_000);
    return { externalId: String(r.externalId ?? '') };
  }
  async fetchHistory(name: string, opts: { since: number; maxMessages: number }): Promise<WhatsAppHistory> {
    const r = await this.hub.command<WhatsAppHistory>(name, 'history', { since: opts.since, maxMessages: opts.maxMessages }, 120_000);
    return sanitizeHistory(r, opts.maxMessages);
  }
  async fetchProfilePicture(name: string, jid: string) {
    const r = await this.hub.command<{ mime?: string; base64?: string } | null>(name, 'avatar', { jid }, 30_000);
    if (!r?.base64) return null;
    const data = Buffer.from(r.base64, 'base64');
    return data.length ? { mime: /^image\/(jpeg|png|webp)$/.test(String(r.mime)) ? String(r.mime) : 'image/jpeg', data: new Uint8Array(data) } : null;
  }

  /** Eventos que a extensão entrega já normalizados ({ source: 'rf-bridge', instance, events }); o resto é descartado. */
  parseWebhook(raw: unknown): WhatsAppEvent[] {
    const b = raw as any;
    if (!b || b.source !== 'rf-bridge' || typeof b.instance !== 'string' || !Array.isArray(b.events)) return [];
    const out: WhatsAppEvent[] = [];
    for (const e of b.events.slice(0, 200)) {
      if (e?.kind === 'revoke' && typeof e.externalId === 'string' && e.externalId) { out.push({ kind: 'revoke', instance: b.instance, externalId: e.externalId.slice(0, 128), fromMe: !!e.fromMe }); continue; }
      if (!e || e.kind !== 'message') continue;
      const from = String(e.from ?? '');
      const externalId = String(e.externalId ?? '').slice(0, 128);
      if (!PN.test(from) || !externalId) continue;
      const img = e.image && typeof e.image === 'object' && /^image\/[\w.+-]+$/.test(String(e.image.mimeType)) ? e.image : null;
      const aud = e.audio && typeof e.audio === 'object' && /^audio\/[\w.+-]+(;.*)?$/.test(String(e.audio.mimeType)) ? e.audio : null;
      out.push({
        kind: 'message', instance: b.instance, externalId, from, remoteJid: typeof e.remoteJid === 'string' ? e.remoteJid.slice(0, 80) : from,
        pushName: typeof e.pushName === 'string' ? e.pushName.slice(0, 80) : undefined, fromMe: !!e.fromMe,
        text: typeof e.text === 'string' ? e.text.slice(0, 4096) : undefined,
        image: img ? { mimeType: String(img.mimeType), caption: typeof img.caption === 'string' ? img.caption.slice(0, 1024) : undefined, base64: typeof img.base64 === 'string' && img.base64.length <= 7_000_000 ? img.base64 : undefined } : undefined,
        audio: aud ? { mimeType: String(aud.mimeType).slice(0, 60), seconds: Number(aud.seconds) > 0 ? Math.min(3600, Math.round(Number(aud.seconds))) : undefined, ptt: !!aud.ptt, base64: typeof aud.base64 === 'string' && aud.base64.length <= 4_000_000 ? aud.base64 : undefined } : undefined,
        sticker: e.sticker && typeof e.sticker === 'object' && /^image\/[\w.+-]+$/.test(String(e.sticker.mimeType)) ? { mimeType: String(e.sticker.mimeType), animated: !!e.sticker.animated, base64: typeof e.sticker.base64 === 'string' && e.sticker.base64.length <= 1_400_000 ? e.sticker.base64 : undefined } : undefined,
        contacts: Array.isArray(e.contacts) ? e.contacts.slice(0, 10).filter((c: any) => c && typeof c === 'object').map((c: any) => ({ name: String(c.name ?? 'Contato').slice(0, 80), phones: (Array.isArray(c.phones) ? c.phones : []).map((p: unknown) => String(p).replace(/\D/g, '')).filter((p: string) => p.length >= 8 && p.length <= 15).slice(0, 5) })) : undefined,
        at: Number.isFinite(Number(e.at)) && Number(e.at) > 0 ? Number(e.at) : Date.now(),
      });
    }
    return out;
  }
}

function sanitizeHistory(h: any, max: number): WhatsAppHistory {
  const messages = (Array.isArray(h?.messages) ? h.messages : []).slice(0, max).filter((m: any) => m && typeof m.externalId === 'string' && typeof m.chat === 'string')
    .map((m: any) => ({ externalId: m.externalId.slice(0, 128), chat: m.chat.slice(0, 80), from: typeof m.from === 'string' && PN.test(m.from) ? m.from : null, fromMe: !!m.fromMe, at: Number(m.at) || 0, text: String(m.text ?? '').slice(0, 4000), kind: m.kind === 'image' ? 'image' as const : 'text' as const, pushName: typeof m.pushName === 'string' ? m.pushName.slice(0, 80) : undefined }));
  const unread = (Array.isArray(h?.unread) ? h.unread : []).filter((u: any) => u && typeof u.chat === 'string')
    .map((u: any) => ({ chat: u.chat.slice(0, 80), from: typeof u.from === 'string' && PN.test(u.from) ? u.from : null, count: Math.max(0, Math.min(9999, Number(u.count) || 0)) }));
  return { messages, unread };
}

/**
 * Escolhe, por loja, onde o WhatsApp roda: no servidor (Evolution) ou no navegador da loja (extensão). Todo o resto do
 * sistema continua chamando o mesmo gateway.
 */
export class RoutingWhatsAppGateway implements WhatsAppGateway {
  constructor(private readonly server: WhatsAppGateway, private readonly browser: BrowserBridgeGateway, private readonly modeOf: (instanceName: string) => 'server' | 'browser') {}
  private pick(name: string): WhatsAppGateway { return this.modeOf(name) === 'browser' ? this.browser : this.server; }

  createInstance(name: string, webhookUrl: string, token?: string) { return this.pick(name).createInstance(name, webhookUrl, token); }
  getQr(name: string) { return this.pick(name).getQr(name); }
  getStatus(name: string) { return this.pick(name).getStatus(name); }
  disconnect(name: string) { return this.pick(name).disconnect(name); }
  sendText(name: string, to: string, text: string, opts?: { typingMs?: number }) { return this.pick(name).sendText(name, to, text, opts); }
  async markRead(name: string, remoteJid: string, messageId: string) { const g = this.pick(name); if (g.markRead) await g.markRead(name, remoteJid, messageId); }
  sendImage(name: string, to: string, media: string, caption?: string, mime?: string) { return this.pick(name).sendImage(name, to, media, caption, mime); }
  sendAudio(name: string, to: string, base64: string, opts?: { recordingMs?: number }) {
    const g = this.pick(name);
    if (!g.sendAudio) return Promise.reject(new Error('Envio de áudio indisponível'));
    return g.sendAudio(name, to, base64, opts);
  }
  fetchHistory(name: string, opts: { since: number; maxMessages: number }) { const g = this.pick(name); return g.fetchHistory ? g.fetchHistory(name, opts) : Promise.resolve({ messages: [], unread: [] }); }
  fetchProfilePicture(name: string, jid: string) { const g = this.pick(name); return g.fetchProfilePicture ? g.fetchProfilePicture(name, jid) : Promise.resolve(null); }
  async ensureWebhook(name: string, webhookUrl: string) { const g = this.pick(name); if (g.ensureWebhook) await g.ensureWebhook(name, webhookUrl); }
  downloadMedia(name: string, ref: WaMessageRef) { const g = this.pick(name); return g.downloadMedia ? g.downloadMedia(name, ref) : Promise.resolve(null); }
  deleteForEveryone(name: string, ref: WaMessageRef) {
    const g = this.pick(name);
    return g.deleteForEveryone ? g.deleteForEveryone(name, ref) : Promise.reject(new Error('Apagar para todos indisponível neste chip'));
  }
  sendMedia(name: string, to: string, m: MediaOut) {
    const g = this.pick(name);
    return g.sendMedia ? g.sendMedia(name, to, m) : Promise.reject(new Error('Envio de vídeo/arquivo indisponível neste chip'));
  }
  parseWebhook(raw: unknown): WhatsAppEvent[] { return (raw as any)?.source === 'rf-bridge' ? this.browser.parseWebhook(raw) : this.server.parseWebhook(raw); }
}
