import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';

/**
 * FakeEvolutionApiServer — servidor HTTP local que imita a Evolution API v2 (mesmos endpoints e formatos)
 * e dispara webhooks. Usado nos testes de integração e no e2e através do adaptador real.
 */
export interface FakeInstance { name: string; token: string; state: 'open' | 'close' | 'connecting'; webhookUrl: string; number: string }
export interface SentMessage { instance: string; number: string; text?: string; media?: string; caption?: string; audio?: string; mediatype?: string; fileName?: string; id: string; at: number }

/** QR de mentira (não é um QR válido): padrão 25×25 determinístico com os três "olhos", como SVG em data URL. */
function fakeQrSvg(): string {
  const n = 25; let seed = 7; let d = '';
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const finder = (x: number, y: number) => `M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}v5h5v-5z M${x + 2} ${y + 2}h3v3h-3z `;
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (inFinder(x, y)) continue; if (rnd() > 0.52) d += `M${x} ${y}h1v1h-1z`; }
  const path = finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7) + d;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 25 25" shape-rendering="crispEdges"><path d="${path}" fill="#070908" fill-rule="evenodd"/></svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
const TINY_QR = fakeQrSvg();

export class FakeEvolutionApiServer {
  readonly instances = new Map<string, FakeInstance>();
  readonly sent: SentMessage[] = [];
  readonly requests: { method: string; path: string; apikey: string | undefined }[] = [];
  private server: Server | null = null;
  port = 0;
  /** se true, conectar via QR acontece sozinho ao pedir /instance/connect */
  autoConnect = false;
  failSends = false;
  /** histórico guardado pela Evolution (formato de /chat/findMessages) e conversas (/chat/findChats) */
  history: any[] = [];
  chats: any[] = [];
  /** fotos de perfil por jid/dígitos ("123@lid" ou "5585..."), servidas em /pp/<jid> */
  pictures = new Map<string, Buffer>();
  /** arquivos que a Evolution guarda por id de mensagem (/chat/getBase64FromMediaMessage) */
  media = new Map<string, { base64: string; mimetype: string }>();
  /** mensagens apagadas para todos (/chat/deleteMessageForEveryone) */
  readonly deleted: { instance: string; id: string; remoteJid: string; fromMe: boolean }[] = [];
  constructor(readonly apiKey = 'evo-global-key') {}

  get url() { return `http://127.0.0.1:${this.port}`; }

  async start(port = 0): Promise<this> {
    this.server = createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const url = new URL(req.url ?? '/', 'http://x');
        const send = (code: number, obj: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
        const key = req.headers.apikey as string | undefined;
        this.requests.push({ method: req.method ?? '', path: url.pathname, apikey: key });
        const inst = decodeURIComponent(url.pathname.split('/').pop() ?? '');
        if (req.method === 'GET' && url.pathname.startsWith('/pp/')) {
          const img = this.pictures.get(inst);
          if (!img) return send(404, { message: 'not found' });
          res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(img); return;
        }
        const isInstanceKey = [...this.instances.values()].some((i) => i.token === key);
        if (key !== this.apiKey && !isInstanceKey) return send(401, { status: 401, error: 'Unauthorized', response: { message: 'Unauthorized' } });
        let json: any = {};
        try { json = body ? JSON.parse(body) : {}; } catch { return send(400, { message: 'bad json' }); }
        if (req.method === 'POST' && url.pathname === '/instance/create') {
          const name = String(json.instanceName);
          const token = json.token ? String(json.token) : randomBytes(16).toString('hex').toUpperCase();
          this.instances.set(name, { name, token, state: 'connecting', webhookUrl: json.webhook?.url ?? '', number: '' });
          return send(201, { instance: { instanceName: name, instanceId: randomBytes(8).toString('hex'), status: 'created' }, hash: token, qrcode: { base64: TINY_QR, code: '2@fake' } });
        }
        if (req.method === 'GET' && url.pathname.startsWith('/instance/connect/')) {
          const i = this.instances.get(inst) ?? this.ensure(inst);
          if (this.autoConnect) setTimeout(() => void this.connect(inst), 10);
          return send(200, { pairingCode: 'WZYEH1YY', code: '2@fake', base64: i.state === 'open' ? undefined : TINY_QR, count: 1 });
        }
        if (req.method === 'GET' && url.pathname.startsWith('/instance/connectionState/')) {
          const i = this.instances.get(inst);
          return send(200, { instance: { instanceName: inst, state: i?.state ?? 'close' } });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/message/sendText/')) {
          if (this.failSends) return send(500, { message: 'send failed' });
          const id = '3EB0' + randomBytes(8).toString('hex').toUpperCase();
          this.sent.push({ instance: inst, number: String(json.number), text: String(json.text), id, at: Date.now() });
          return send(201, { key: { remoteJid: `${json.number}@s.whatsapp.net`, fromMe: true, id }, message: { conversation: json.text }, messageTimestamp: Math.floor(Date.now() / 1000), status: 'PENDING' });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/message/sendMedia/')) {
          const id = '3EB0' + randomBytes(8).toString('hex').toUpperCase();
          this.sent.push({ instance: inst, number: String(json.number), media: json.media, caption: json.caption, mediatype: json.mediatype, fileName: json.fileName, id, at: Date.now() });
          return send(201, { key: { remoteJid: `${json.number}@s.whatsapp.net`, fromMe: true, id }, status: 'PENDING' });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/message/sendWhatsAppAudio/')) {
          const id = '3EB0' + randomBytes(8).toString('hex').toUpperCase();
          this.sent.push({ instance: inst, number: String(json.number), audio: String(json.audio ?? ''), id, at: Date.now() });
          return send(201, { key: { remoteJid: `${json.number}@s.whatsapp.net`, fromMe: true, id }, status: 'PENDING' });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/chat/findChats/')) return send(200, this.chats);
        if (req.method === 'POST' && url.pathname.startsWith('/chat/getBase64FromMediaMessage/')) {
          const f = this.media.get(String(json.message?.key?.id ?? ''));
          return f ? send(201, { mediaType: 'audioMessage', mimetype: f.mimetype, base64: f.base64 }) : send(400, { response: { message: 'Message not found' } });
        }
        if (req.method === 'DELETE' && url.pathname.startsWith('/chat/deleteMessageForEveryone/')) {
          this.deleted.push({ instance: inst, id: String(json.id), remoteJid: String(json.remoteJid), fromMe: !!json.fromMe });
          return send(201, { key: { id: json.id }, status: 'PENDING' });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/webhook/set/')) { const i = this.ensure(inst); i.webhookUrl = json.webhook?.url ?? i.webhookUrl; return send(201, { webhook: json.webhook }); }
        if (req.method === 'POST' && url.pathname.startsWith('/chat/fetchProfilePictureUrl/')) {
          const jid = String(json.number ?? '');
          return send(200, { wuid: jid, profilePictureUrl: this.pictures.has(jid) ? `${this.url}/pp/${encodeURIComponent(jid)}` : null });
        }
        if (req.method === 'POST' && url.pathname.startsWith('/chat/findMessages/')) {
          const all = [...this.history].sort((a, b) => Number(b.messageTimestamp) - Number(a.messageTimestamp));
          const offset = Number(json.offset ?? 50); const page = Number(json.page ?? 1);
          return send(200, { messages: { total: all.length, pages: Math.max(1, Math.ceil(all.length / offset)), currentPage: page, records: all.slice((page - 1) * offset, page * offset) } });
        }
        if (req.method === 'DELETE' && url.pathname.startsWith('/instance/logout/')) {
          const i = this.instances.get(inst); if (i) i.state = 'close';
          return send(200, { status: 'SUCCESS', error: false, response: { message: 'Instance logged out' } });
        }
        return send(404, { message: 'not found' });
      });
    });
    await new Promise<void>((r) => this.server!.listen(port, '127.0.0.1', () => r()));
    this.port = (this.server!.address() as any).port;
    return this;
  }
  async stop() { await new Promise<void>((r) => (this.server ? this.server.close(() => r()) : r())); }

  ensure(name: string, webhookUrl = '') {
    let i = this.instances.get(name);
    if (!i) { i = { name, token: randomBytes(16).toString('hex').toUpperCase(), state: 'close', webhookUrl, number: '' }; this.instances.set(name, i); }
    return i;
  }

  /** Simula a leitura do QR: muda para open e dispara CONNECTION_UPDATE. */
  async connect(name: string, number = '5585991042280') {
    const i = this.ensure(name);
    i.state = 'open'; i.number = number;
    return this.post(i, { event: 'connection.update', instance: name, data: { instance: name, state: 'open', statusReason: 200, wuid: `${number}@s.whatsapp.net` } });
  }

  /** Simula mensagem recebida de um cliente (MESSAGES_UPSERT). */
  async receive(name: string, fromNumber: string, text: string, pushName = 'Cliente', image?: { base64: string; mimetype: string; caption?: string }) {
    const i = this.ensure(name);
    const id = 'BAE5' + randomBytes(8).toString('hex').toUpperCase();
    const message = image ? { imageMessage: { mimetype: image.mimetype, caption: image.caption }, base64: image.base64 } : { conversation: text };
    const payload = { event: 'messages.upsert', instance: name, data: { key: { remoteJid: `${fromNumber}@s.whatsapp.net`, fromMe: false, id }, pushName, message, messageType: image ? 'imageMessage' : 'conversation', messageTimestamp: Math.floor(Date.now() / 1000) }, apikey: i.token, date_time: new Date().toISOString(), server_url: this.url };
    const res = await this.post(i, payload);
    return { id, status: res.status, body: res.body };
  }

  /** Simula mensagem de voz do cliente (audioMessage com o arquivo em base64, como a Evolution manda). */
  async receiveAudio(name: string, fromNumber: string, audio: { base64: string; mimetype?: string; seconds?: number }, pushName = 'Cliente') {
    const i = this.ensure(name);
    const id = 'BAE5' + randomBytes(8).toString('hex').toUpperCase();
    const message = { audioMessage: { mimetype: audio.mimetype ?? 'audio/ogg; codecs=opus', seconds: audio.seconds ?? 4, ptt: true }, base64: audio.base64 };
    const payload = { event: 'messages.upsert', instance: name, data: { key: { remoteJid: `${fromNumber}@s.whatsapp.net`, fromMe: false, id }, pushName, message, messageType: 'audioMessage', messageTimestamp: Math.floor(Date.now() / 1000) }, apikey: i.token, date_time: new Date().toISOString(), server_url: this.url };
    const res = await this.post(i, payload);
    return { id, status: res.status, body: res.body };
  }

  /** Simula mensagem enviada pelo celular da loja (fora do painel): MESSAGES_UPSERT com fromMe. */
  async sendFromPhone(name: string, toNumber: string, text: string, id = '3EB0' + randomBytes(8).toString('hex').toUpperCase()) {
    const i = this.ensure(name);
    const payload = { event: 'messages.upsert', instance: name, data: { key: { remoteJid: `${toNumber}@s.whatsapp.net`, fromMe: true, id }, pushName: 'Você', message: { conversation: text }, messageType: 'conversation', messageTimestamp: Math.floor(Date.now() / 1000) }, apikey: i.token, date_time: new Date().toISOString(), server_url: this.url };
    const res = await this.post(i, payload);
    return { id, status: res.status, body: res.body };
  }

  /** Webhook cru (qualquer evento/mensagem, como a Evolution manda): contatos, áudio sem base64, apagar para todos. */
  async raw(name: string, event: string, data: unknown) {
    const i = this.ensure(name);
    return this.post(i, { event, instance: name, data, apikey: i.token, date_time: new Date().toISOString(), server_url: this.url });
  }

  private async post(i: FakeInstance, payload: unknown) {
    if (!i.webhookUrl) return { status: 0, body: null as any };
    const r = await fetch(i.webhookUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    const t = await r.text();
    let body: any = t; try { body = JSON.parse(t); } catch {}
    return { status: r.status, body };
  }
}
