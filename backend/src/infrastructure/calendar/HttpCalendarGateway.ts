import { createSign } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { CalendarGateway, BusyInterval } from '../../ports';
import { DomainError } from '../../domain/errors';
import { busyFromIcs } from './ics';

/**
 * Agendas externas por HTTP:
 * - Google Agenda pela conta de serviço do Recuperafone (a loja compartilha a agenda com o e-mail dela, com permissão
 *   de "fazer alterações"): lê o livre/ocupado e cria o evento ao marcar. Sem tela de consentimento nem aprovação do app;
 * - endereço secreto iCal (Google, Outlook, iCloud): só lê o ocupado;
 * - Calendly pelo token pessoal da loja: horários livres do tipo de evento (cada um com o link para confirmar).
 */
export interface CalendarHttpOptions {
  /** JSON da conta de serviço do Google (cru ou em base64) */
  googleServiceAccount?: string;
  googleApiUrl?: string; googleTokenUrl?: string; calendlyApiUrl?: string;
  /** testes: aceita endereço iCal em rede local */
  allowPrivateIcs?: boolean;
}

const WEEK = 7 * 86_400_000;
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

function readServiceAccount(raw?: string): { email: string; key: string } | null {
  if (!raw?.trim()) return null;
  const txt = raw.trim().startsWith('{') ? raw : Buffer.from(raw.trim(), 'base64').toString('utf8');
  try { const j = JSON.parse(txt); return j.client_email && j.private_key ? { email: String(j.client_email), key: String(j.private_key) } : null; } catch { return null; }
}

/** IPs internos não podem ser lidos por URL colada pela loja (proteção contra SSRF). */
function privateIp(ip: string): boolean {
  if (isIP(ip) === 6) { const x = ip.toLowerCase(); return x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80') || x === '::' || x.startsWith('::ffff:') && privateIp(x.slice(7)); }
  const p = ip.split('.').map(Number);
  return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || p[0] >= 224;
}

export class HttpCalendarGateway implements CalendarGateway {
  private sa: { email: string; key: string } | null;
  private token: { value: string; exp: number } | null = null;
  private google: string; private googleToken: string; private calendly: string;
  constructor(private opts: CalendarHttpOptions, private fetchImpl: typeof fetch = fetch, private now: () => number = Date.now) {
    this.sa = readServiceAccount(opts.googleServiceAccount);
    this.google = (opts.googleApiUrl ?? 'https://www.googleapis.com').replace(/\/+$/, '');
    this.googleToken = opts.googleTokenUrl ?? 'https://oauth2.googleapis.com/token';
    this.calendly = (opts.calendlyApiUrl ?? 'https://api.calendly.com').replace(/\/+$/, '');
  }

  googleServiceEmail() { return this.sa?.email ?? null; }

  private async googleAccess(): Promise<string> {
    if (!this.sa) throw new DomainError('CONFLICT', 'A conexão com o Google Agenda ainda não foi configurada no servidor');
    const now = this.now();
    if (this.token && this.token.exp - 60_000 > now) return this.token.value;
    const iat = Math.floor(now / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = b64url(JSON.stringify({ iss: this.sa.email, scope: 'https://www.googleapis.com/auth/calendar', aud: this.googleToken, iat, exp: iat + 3600 }));
    const sig = b64url(createSign('RSA-SHA256').update(`${head}.${claims}`).sign(this.sa.key));
    const r = await this.fetchImpl(this.googleToken, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${sig}` }).toString(), signal: AbortSignal.timeout(10_000) });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new DomainError('CONFLICT', 'O Google recusou a conta de serviço do Recuperafone');
    this.token = { value: j.access_token, exp: now + Number(j.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  private async googleCall(path: string, init: { method?: string; body?: unknown } = {}): Promise<any> {
    const tok = await this.googleAccess();
    const r = await this.fetchImpl(`${this.google}${path}`, { method: init.method ?? 'GET', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(10_000) });
    if (r.status === 204) return {};
    const j: any = await r.json().catch(() => ({}));
    if (r.status === 404 || r.status === 403) throw new DomainError('CONFLICT', `A agenda não está compartilhada com ${this.sa!.email} (com permissão para fazer alterações)`);
    if (!r.ok) throw new DomainError('CONFLICT', `O Google Agenda respondeu ${r.status}${j?.error?.message ? `: ${String(j.error.message).slice(0, 120)}` : ''}`);
    return j;
  }

  async googleBusy(calendarId: string, from: number, to: number): Promise<BusyInterval[]> {
    const j = await this.googleCall('/calendar/v3/freeBusy', { method: 'POST', body: { timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(), items: [{ id: calendarId }] } });
    const cal = j.calendars?.[calendarId];
    if (!cal) throw new DomainError('CONFLICT', 'O Google não devolveu esta agenda');
    if (cal.errors?.length) throw new DomainError('CONFLICT', cal.errors[0].reason === 'notFound' ? `A agenda ${calendarId} não está compartilhada com ${this.sa!.email}` : `Erro do Google Agenda: ${cal.errors[0].reason}`);
    return (cal.busy ?? []).map((b: any) => ({ start: Date.parse(b.start), end: Date.parse(b.end) })).filter((b: BusyInterval) => Number.isFinite(b.start) && Number.isFinite(b.end));
  }

  async googleCreateEvent(calendarId: string, ev: { summary: string; description: string; start: number; end: number }) {
    const j = await this.googleCall(`/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, { method: 'POST', body: { summary: ev.summary, description: ev.description, start: { dateTime: new Date(ev.start).toISOString() }, end: { dateTime: new Date(ev.end).toISOString() } } });
    return { id: String(j.id ?? ''), link: j.htmlLink ? String(j.htmlLink) : null };
  }

  async googleDeleteEvent(calendarId: string, eventId: string) {
    await this.googleCall(`/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' }).catch((e) => { if (!/não está compartilhada/.test(String(e?.message))) throw e; });
  }

  async icsBusy(url: string, from: number, to: number, tzOffsetMin: number): Promise<BusyInterval[]> {
    let u = url.trim().replace(/^webcal:\/\//i, 'https://');
    for (let hop = 0; hop < 4; hop++) {
      const parsed = new URL(u);
      if (parsed.protocol !== 'https:' && !(this.opts.allowPrivateIcs && parsed.protocol === 'http:')) throw new DomainError('VALIDATION', 'Use o endereço que começa com https://');
      if (!this.opts.allowPrivateIcs) {
        const host = parsed.hostname.replace(/^\[|\]$/g, '');
        const ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((x) => x.address);
        if (!ips.length || ips.some(privateIp)) throw new DomainError('VALIDATION', 'Endereço da agenda inválido');
      }
      const r = await this.fetchImpl(u, { redirect: 'manual', headers: { accept: 'text/calendar, */*' }, signal: AbortSignal.timeout(10_000) });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location')!, u).toString(); continue; }
      if (r.status === 404 || r.status === 403 || r.status === 401) throw new DomainError('CONFLICT', 'A agenda não foi encontrada nesse endereço (confira o endereço secreto)');
      if (!r.ok) throw new DomainError('CONFLICT', `A agenda respondeu ${r.status}`);
      const len = Number(r.headers.get('content-length') ?? 0);
      if (len > 5_000_000) throw new DomainError('CONFLICT', 'Agenda grande demais para ler');
      const text = await r.text();
      if (text.length > 5_000_000) throw new DomainError('CONFLICT', 'Agenda grande demais para ler');
      if (!/BEGIN:VCALENDAR/.test(text)) throw new DomainError('CONFLICT', 'O endereço não é de uma agenda (iCal)');
      return busyFromIcs(text, from, to, tzOffsetMin);
    }
    throw new DomainError('CONFLICT', 'Redirecionamentos demais no endereço da agenda');
  }

  private async calendlyCall(token: string, path: string, q: Record<string, string> = {}): Promise<any> {
    const qs = new URLSearchParams(q).toString();
    const r = await this.fetchImpl(`${this.calendly}${path}${qs ? `?${qs}` : ''}`, { headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10_000) });
    const j: any = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new DomainError('CONFLICT', 'O Calendly recusou o token (gere outro em Integrações → API e webhooks)');
    if (!r.ok) throw new DomainError('CONFLICT', `O Calendly respondeu ${r.status}${j?.message ? `: ${String(j.message).slice(0, 120)}` : ''}`);
    return j;
  }

  async calendlyMe(token: string) {
    const j = await this.calendlyCall(token, '/users/me');
    return { uri: String(j.resource?.uri ?? ''), name: String(j.resource?.name ?? ''), schedulingUrl: j.resource?.scheduling_url ?? null };
  }

  async calendlyEventTypes(token: string, userUri: string) {
    const j = await this.calendlyCall(token, '/event_types', { user: userUri, active: 'true', count: '100' });
    return (j.collection ?? []).filter((e: any) => e.active !== false).map((e: any) => ({ uri: String(e.uri), name: String(e.name ?? 'Reunião'), durationMin: Number(e.duration ?? 30), schedulingUrl: e.scheduling_url ?? null }));
  }

  /** O Calendly aceita no máximo 7 dias por consulta e só datas futuras: consulta em blocos. */
  private windows(from: number, to: number) {
    const out: [number, number][] = [];
    for (let s = Math.max(from, this.now() + 60_000); s < to; s += WEEK) out.push([s, Math.min(to, s + WEEK - 60_000)]);
    return out;
  }

  async calendlySlots(token: string, eventTypeUri: string, from: number, to: number) {
    const out: { start: number; url: string | null }[] = [];
    for (const [a, b] of this.windows(from, to)) {
      const j = await this.calendlyCall(token, '/event_type_available_times', { event_type: eventTypeUri, start_time: new Date(a).toISOString(), end_time: new Date(b).toISOString() });
      for (const s of j.collection ?? []) if ((s.status ?? 'available') === 'available') out.push({ start: Date.parse(s.start_time), url: s.scheduling_url ?? null });
    }
    return out.filter((s) => Number.isFinite(s.start)).sort((x, y) => x.start - y.start);
  }

  async calendlyBusy(token: string, userUri: string, from: number, to: number) {
    const out: BusyInterval[] = [];
    for (const [a, b] of this.windows(from, to)) {
      const j = await this.calendlyCall(token, '/user_busy_times', { user: userUri, start_time: new Date(a).toISOString(), end_time: new Date(b).toISOString() });
      for (const s of j.collection ?? []) out.push({ start: Date.parse(s.start_time), end: Date.parse(s.end_time) });
    }
    return out.filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end));
  }
}
