import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { securityRoutes } from './controllers/security';
import { isScannerPath } from '../../domain/security';
import { mfaMissing } from '../../application/security/mfa';
import { affiliateRedirect } from '../../application/billing/affiliates';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib';
import type { Deps, Actor } from '../../application/shared';
import { DomainError, type ErrorCode } from '../../domain/errors';
import { Router, type Ctx } from './router';
import { SlidingWindowRateLimiter } from '../security/rateLimit';
import { authRoutes } from './controllers/auth';
import { tenantRoutes } from './controllers/tenant';
import { adminRoutes } from './controllers/admin';
import { webhookRoutes } from './controllers/webhooks';
import { bridgeRoutes } from './controllers/bridge';
import { scopeFor, canSee } from '../../application/team/access';
import { maskString } from '../logging/logger';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION: 400, NOT_FOUND: 404, CONFLICT: 409, FORBIDDEN: 403, UNAUTHORIZED: 401, INVALID_TRANSITION: 409, INSUFFICIENT_STOCK: 409,
  RATE_LIMITED: 429, LOCKED: 423, PAYLOAD_TOO_LARGE: 413, UNSUPPORTED_MEDIA_TYPE: 415, BAD_SIGNATURE: 401, REPLAY: 409, PLAN_LIMIT: 402,
  SUSPENDED: 403, INTERNAL: 500, UPSTREAM: 502,
};
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.zip': 'application/zip', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json', '.map': 'application/json' };
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

export interface ServerOptions { staticDir: string | null; allowedOrigins: string[]; whatsappWebhookSecret: string; trustProxy?: boolean }

export function securityHeaders(res: ServerResponse, allowLocalImg = false) {
  res.setHeader('Content-Security-Policy', allowLocalImg ? CSP.replace("img-src 'self' data: https:;", "img-src 'self' data: https: http://127.0.0.1:* http://localhost:*;") : CSP);
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // microfone só do próprio site: o atendente grava áudio na conversa (nenhum iframe de fora usa)
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.removeHeader('X-Powered-By');
}

function parseCookies(h: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (h ?? '').split(';')) { const i = part.indexOf('='); if (i > 0) { const k = part.slice(0, i).trim(); try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignora */ } } }
  return out;
}

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > limit) { reject(new DomainError('PAYLOAD_TOO_LARGE', `Corpo maior que ${Math.round(limit / 1024 / 1024)} MB`)); req.resume(); return; }
    let size = 0; const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > limit) { reject(new DomainError('PAYLOAD_TOO_LARGE', `Corpo maior que ${Math.round(limit / 1024 / 1024)} MB`)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  const s = JSON.stringify(body ?? null);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(s);
}

export function buildRouter(d: Deps, opts: ServerOptions) {
  const r = new Router();
  authRoutes(r, d); tenantRoutes(r, d); adminRoutes(r, d); securityRoutes(r, d); webhookRoutes(r, d, opts); bridgeRoutes(r, d);
  return r;
}

export function createHttpServer(d: Deps, opts: ServerOptions): Server & { router: Router } {
  const router = buildRouter(d, opts);
  const now = () => d.clock.now();
  const wall = () => Date.now();
  const limiters = {
    login: new SlidingWindowRateLimiter(10, 60_000, wall),
    loginIp: new SlidingWindowRateLimiter(100, 60_000, wall),
    otp: new SlidingWindowRateLimiter(5, 10 * 60_000, wall),
    otpIp: new SlidingWindowRateLimiter(30, 10 * 60_000, wall),
    register: new SlidingWindowRateLimiter(5, 60 * 60_000, wall),
    refresh: new SlidingWindowRateLimiter(120, 60_000, wall),
    webhook: new SlidingWindowRateLimiter(600, 60_000, wall),
    global: new SlidingWindowRateLimiter(1200, 60_000, wall),
  };
  void now;

  const server = createServer(async (req, res) => {
    securityHeaders(res, d.config.env !== 'production');
    const url = new URL(req.url ?? '/', 'http://localhost');
    const ip = (opts.trustProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() : '') || req.socket.remoteAddress || '0.0.0.0';
    // firewall da aplicação: IP/faixa bloqueada não passa de nada (nem do site); varredura de falhas vira bloqueio
    const guard = d.guard;
    if (guard) {
      const verdict = guard.check(ip, { adminApi: url.pathname.startsWith('/api/v1/admin/') });
      if (verdict.block) { res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end('Acesso bloqueado.'); return; }
      if (isScannerPath(url.pathname)) { guard.record('scanner.probe', { ip, path: url.pathname, detail: { method: req.method, ua: String(req.headers['user-agent'] ?? '').slice(0, 120) } }); res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Não encontrado'); return; }
    }
    const origin = req.headers.origin;
    let sameOrigin = false;
    try { sameOrigin = !!origin && new URL(origin).host === req.headers.host; } catch { sameOrigin = false; }
    const originOk = !origin || sameOrigin || opts.allowedOrigins.includes(origin);
    // CORS com allowlist (o SPA é servido na mesma origem; outras origens só se listadas)
    if (origin && !sameOrigin && opts.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type, x-csrf-token');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') { res.writeHead(origin && opts.allowedOrigins.includes(origin) ? 204 : 403); res.end(); return; }

    // link de afiliado: conta o clique, guarda a indicação e leva ao cadastro
    if (/^\/r\/[\w-]{1,40}\/?$/.test(url.pathname) && req.method === 'GET') {
      const r = affiliateRedirect(d, url.pathname.split('/')[2]);
      res.writeHead(302, { location: r.location, 'cache-control': 'no-store', ...(r.cookie ? { 'set-cookie': r.cookie } : {}) }); res.end(); return;
    }
    if (!url.pathname.startsWith('/api/')) return serveStatic(opts.staticDir, url.pathname, req, res);
    if (!url.pathname.startsWith('/api/v1/')) return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'Rota não encontrada' } });
    const path = url.pathname.slice('/api/v1'.length);
    const started = wall();
    try {
      // webhooks e a extensão do navegador (/bridge/) se autenticam por segredo/token no cabeçalho, nunca por cookie:
      // não há CSRF a evitar, e a extensão chega com Origin "chrome-extension://…"
      if (!originOk && req.method !== 'GET' && !path.startsWith('/webhooks/') && !path.startsWith('/bridge/')) throw new DomainError('FORBIDDEN', 'Origem não permitida');
      if (!limiters.global.hit(ip).allowed) { guard?.rateLimited(ip, path); throw new DomainError('RATE_LIMITED', 'Muitas requisições'); }
      if (path === '/events' && req.method === 'GET') return sse(d, req, res, url);
      const m = router.match(req.method ?? 'GET', path);
      if (!m) throw new DomainError('NOT_FOUND', 'Rota não encontrada');
      if ('allowed' in m) { res.setHeader('Allow', m.allowed.join(', ')); return sendJson(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Método não permitido' } }); }
      const { route, params } = m;
      // autenticação + RBAC
      let actor: Actor | null = null;
      if (route.opts.auth !== 'none') {
        const h = req.headers.authorization;
        if (!h || !h.startsWith('Bearer ')) throw new DomainError('UNAUTHORIZED', 'Token ausente');
        const claims = d.tokens.verify(h.slice(7));
        const u = d.repos.users.get(claims.sub);
        if (!u || u.role !== claims.role || u.tenantId !== claims.tid) throw new DomainError('UNAUTHORIZED', 'Sessão inválida');
        if (u.tenantId && d.repos.tenants.get(u.tenantId)?.status === 'suspended') throw new DomainError('SUSPENDED', 'Loja suspensa');
        if (d.repos.security.isDisabled(u.id)) throw new DomainError('UNAUTHORIZED', 'Conta desativada');
        // admin sem 2FA quando ela é obrigatória: só consegue ver o perfil e ativar a 2FA
        if (mfaMissing(d, u) && !path.startsWith('/me')) throw new DomainError('FORBIDDEN', 'Ative a verificação em 2 etapas para usar o painel admin.', { mfaSetupRequired: true });
        actor = { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name, ip };
        if (!u.lastSeenAt || d.clock.now() - u.lastSeenAt > 60_000) d.repos.users.update({ ...u, lastSeenAt: d.clock.now() });
        if (route.opts.roles && !route.opts.roles.includes(u.role)) throw new DomainError('FORBIDDEN', 'Sem permissão para esta ação');
      }
      // corpo
      let rawBody = ''; let body: any = undefined;
      if (req.method !== 'GET' && req.method !== 'DELETE') {
        const ct = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        route.opts.before?.(req.headers);
        rawBody = await readBody(req, route.opts.bodyLimit ?? 1024 * 1024);
        if (rawBody.length) {
          const allowed = route.opts.contentTypes ?? ['application/json'];
          if (!allowed.includes(ct)) throw new DomainError('UNSUPPORTED_MEDIA_TYPE', `Content-Type deve ser ${allowed.join(' ou ')}`);
          if (ct === 'application/json') { try { body = JSON.parse(rawBody); } catch { throw new DomainError('VALIDATION', 'JSON inválido'); } }
        } else body = {};
      }
      if (route.opts.rateLimit) {
        // chave por IP + identificador (e-mail/telefone) e um teto só por IP
        const kind = route.opts.rateLimit;
        const ident = kind === 'webhook' ? params.tenantKey ?? 'pay' : String(body?.email ?? body?.phone ?? '').toLowerCase().slice(0, 100);
        const checks = [limiters[kind].hit(`${ip}:${ident}`), ...(kind === 'login' || kind === 'otp' ? [limiters[`${kind}Ip` as 'loginIp' | 'otpIp'].hit(ip)] : [])];
        const blocked = checks.find((c) => !c.allowed);
        if (blocked) { guard?.rateLimited(ip, path); res.setHeader('Retry-After', String(Math.ceil(blocked.retryAfterMs / 1000))); throw new DomainError('RATE_LIMITED', 'Muitas tentativas. Aguarde e tente novamente.'); }
      }
      const setCookies: string[] = [];
      const ctx: Ctx = {
        req, res, params, query: url.searchParams, body, rawBody, actor, ip,
        headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
        cookies: parseCookies(req.headers.cookie),
        setCookie(name, value, o) {
          setCookies.push(`${name}=${encodeURIComponent(value)}; Path=${o.path ?? '/'}; Max-Age=${o.maxAge ?? 0}; SameSite=Strict; Secure${o.httpOnly ? '; HttpOnly' : ''}`);
          res.setHeader('Set-Cookie', setCookies);
        },
      };
      const out = await route.handler(ctx);
      sendJson(res, res.statusCode && res.statusCode !== 200 ? res.statusCode : 200, out ?? { ok: true });
    } catch (e) {
      const err = e instanceof DomainError ? e : null;
      const status = err ? STATUS[err.code] ?? 400 : 500;
      if (!err) d.logger.error('unhandled error', { path, err: maskString(String((e as Error)?.stack ?? e)) });
      sendJson(res, status, { error: { code: err?.code ?? 'INTERNAL', message: err?.message ?? 'Erro interno', ...(err?.details ? { details: err.details } : {}) } });
    } finally {
      guard?.metrics.record(res.statusCode, wall() - started);
      if (d.config.env !== 'test') d.logger.info('request', { method: req.method, path: maskString(path), status: res.statusCode, ms: wall() - started, ip });
    }
  });
  return Object.assign(server, { router });
}

/** GET /events — Server-Sent Events filtrados por loja (token via query, pois EventSource não envia headers). */
function sse(d: Deps, req: IncomingMessage, res: ServerResponse, url: URL) {
  const token = url.searchParams.get('access_token') ?? (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '');
  const claims = d.tokens.verify(token ?? '');
  const u = d.repos.users.get(claims.sub);
  if (!u) throw new DomainError('UNAUTHORIZED', 'Sessão inválida');
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
  res.write(`retry: 3000\nevent: ready\ndata: {"ok":true}\n\n`);
  const unsub = d.events.subscribe((e) => {
    if (u.role !== 'platform_admin' && e.tenantId !== u.tenantId) return;
    // notificação é de uma pessoa só
    if (e.type === 'NotificationCreated' && e.userId !== u.id) return;
    // atendente: eventos de conversas fora do alcance dele não chegam (a troca de dono chega, para a lista se atualizar)
    if (u.role === 'agent' && 'conversationId' in e && e.conversationId && e.type !== 'ConversationAssigned') {
      const scope = scopeFor(d, { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name });
      const c = scope ? d.repos.conversations.get(e.tenantId, e.conversationId) : null;
      if (c && !canSee(scope, c)) return;
    }
    res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
  });
  const ping = setInterval(() => res.write(`: ping\n\n`), 25_000);
  const expire = setTimeout(() => res.end(), Math.max(1000, claims.exp * 1000 - d.clock.now()));
  if (d.guard) d.guard.sseClients++;
  req.on('close', () => { unsub(); clearInterval(ping); clearTimeout(expire); if (d.guard) d.guard.sseClients = Math.max(0, d.guard.sseClients - 1); });
}

/** Arquivos estáticos comprimidos uma vez por versão do arquivo (o build troca o mtime). */
const COMPRESSIBLE = new Set(['.js', '.css', '.html', '.svg', '.json', '.txt', '.map']);
const compressed = new Map<string, { mtime: number; br: Buffer; gz: Buffer }>();

async function serveStatic(dir: string | null, pathname: string, req: IncomingMessage, res: ServerResponse) {
  if (!dir) { res.writeHead(404); res.end(); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let p: string;
  try { p = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, ''); } catch { res.writeHead(400); res.end(); return; }
  // o painel (SPA) mora em /app; a raiz é a página de vendas
  if (/^\/app\/?$/.test(p.replace(/\\/g, '/'))) p = 'app.html';
  let file = join(dir, p);
  if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
  try { const st = await stat(file); if (st.isDirectory()) file = join(file, 'index.html'); } catch { file = join(dir, 'index.html'); }
  try {
    const [data, st] = await Promise.all([readFile(file), stat(file)]);
    const ext = extname(file);
    // app.js?v=<hash>: o nome muda a cada build, então pode ficar em cache "para sempre"; o index.html nunca fica
    const versioned = /[?&]v=[0-9a-f]{6,}/.test(req.url ?? '');
    const headers: Record<string, string> = { 'content-type': MIME[ext] ?? 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : versioned ? 'public, max-age=31536000, immutable' : 'public, max-age=300' };
    let body: Buffer = data;
    if (COMPRESSIBLE.has(ext) && data.length > 1024) {
      headers.vary = 'accept-encoding';
      const accept = String(req.headers['accept-encoding'] ?? '');
      const wantsBr = /\bbr\b/.test(accept), wantsGz = /\bgzip\b/.test(accept);
      if (wantsBr || wantsGz) {
        let c = compressed.get(file);
        if (!c || c.mtime !== st.mtimeMs) {
          c = { mtime: st.mtimeMs, br: brotliCompressSync(data, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } }), gz: gzipSync(data, { level: 9 }) };
          compressed.set(file, c);
        }
        body = wantsBr ? c.br : c.gz;
        headers['content-encoding'] = wantsBr ? 'br' : 'gzip';
      }
    }
    headers['content-length'] = String(body.length);
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
}
