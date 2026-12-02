import { createApp, type App, type AppEnv } from '../../src/app';
import { FakeEvolutionApiServer } from '../../src/infrastructure/whatsapp/FakeEvolutionApiServer';
import { FixedClock } from '../../src/infrastructure/events/system';
import { seedDatabase } from '../../src/infrastructure/persistence/sqlite/seed';
import { signPayload } from '../../src/infrastructure/security/hmac';

export const FIXED_NOW = '2026-11-20T14:05:00-03:00';
export const SECRETS = { PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40), WHATSAPP_WEBHOOK_SECRET: 'w'.repeat(40) };

/** Cliente HTTP simples com "cookie jar" (para refresh/CSRF). */
export class Client {
  cookies: Record<string, string> = {};
  token: string | null = null;
  constructor(public base: string) {}
  autoRefresh = true;
  async req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: any; headers: Headers }> {
    const r = await this.raw(method, path, body, headers);
    if (this.autoRefresh && r.status === 401 && r.body?.error?.message === 'Token expirado' && this.cookies.rf_refresh) {
      const rf = await this.raw('POST', '/api/v1/auth/refresh', {}, { 'x-csrf-token': decodeURIComponent(this.cookies.rf_csrf ?? '') });
      if (rf.status === 200) { this.token = rf.body.accessToken; return this.raw(method, path, body, headers); }
    }
    return r;
  }
  async raw(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { ...headers };
    if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
    if (this.token && !h.authorization) h.authorization = `Bearer ${this.token}`;
    const ck = Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
    if (ck) h.cookie = ck;
    const res = await fetch(this.base + path, { method, headers: h, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i); const v = kv.slice(i + 1); if (/Max-Age=0/.test(c)) delete this.cookies[k]; else this.cookies[k] = v; }
    const text = await res.text();
    let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  }
  get(p: string, h?: Record<string, string>) { return this.req('GET', p, undefined, h); }
  post(p: string, b?: unknown, h?: Record<string, string>) { return this.req('POST', p, b ?? {}, h); }
  put(p: string, b?: unknown) { return this.req('PUT', p, b ?? {}); }
  patch(p: string, b?: unknown) { return this.req('PATCH', p, b ?? {}); }
  del(p: string) { return this.req('DELETE', p); }
  async login(email: string, password: string) {
    const r = await this.post('/api/v1/auth/login', { email, password });
    if (r.status !== 200) throw new Error(`login falhou: ${r.status} ${JSON.stringify(r.body)}`);
    this.token = r.body.accessToken; return r;
  }
}

export interface TestCtx { app: App; fake: FakeEvolutionApiServer; base: string; clock: FixedClock; client(): Client; stop(): Promise<void>; signPayment(body: object, tsOffsetSec?: number): { raw: string; signature: string } }

export async function startTestApp(opts: { seed?: boolean; env?: Partial<AppEnv>; fetchImpl?: typeof fetch } = {}): Promise<TestCtx> {
  const fake = await new FakeEvolutionApiServer('evo-test-key').start();
  const clock = new FixedClock(FIXED_NOW);
  const env: AppEnv = { NODE_ENV: 'test', DB_PATH: ':memory:', JWT_SECRET: 'j'.repeat(48), MASTER_KEY: 'm'.repeat(48), EVOLUTION_URL: fake.url, EVOLUTION_API_KEY: 'evo-test-key', LOG_SILENT: process.env.TEST_LOGS ? '0' : '1', SCRYPT_N: '16384', AI_PROVIDER: 'mock', LEAD_PEPPER: 'l'.repeat(40), ...SECRETS, ...opts.env };
  const app = createApp(env, { clock, fetchImpl: opts.fetchImpl });
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', () => r()));
  const base = `http://127.0.0.1:${(app.server.address() as any).port}`;
  app.config.publicUrl = base;
  if (opts.seed) {
    await seedDatabase(app.deps, { fast: true });
    for (const i of app.deps.repos.instances.listAll()) {
      const t = app.deps.repos.tenants.get(i.tenantId)!;
      const fi = fake.ensure(i.instanceName, `${base}/api/v1/webhooks/whatsapp/${t.tenantKey}`);
      if (i.tokenEnc) fi.token = app.deps.cipher.decrypt(i.tokenEnc);
      fi.state = i.status === 'connected' ? 'open' : 'close';
    }
  }
  return {
    app, fake, base, clock,
    client: () => new Client(base),
    signPayment: (body, off = 0) => { const raw = JSON.stringify(body); return { raw, signature: signPayload(SECRETS.PAYMENTS_WEBHOOK_SECRET, raw, Math.floor(clock.now() / 1000) + off) }; },
    stop: async () => { app.worker.stop(); await new Promise<void>((r) => app.server.close(() => r())); await fake.stop(); app.db.close(); },
  };
}
