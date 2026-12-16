import type { Router, Ctx } from '../router';
import type { Deps } from '../../../application/shared';
import { s, parse } from '../validation';
import { registerTenant } from '../../../application/auth/registerTenant';
import { authenticate } from '../../../application/auth/login';
import { enforceCaptcha, captchaFor, completeLogin, verifyMfaLogin, type LoginOutcome } from '../../../application/security/mfa';
import { createHash } from 'node:crypto';
import { rotateSession, revokeByRefresh, issueSession, type IssuedSession } from '../../../application/auth/session';
import { requestOtp, verifyOtpUser } from '../../../application/auth/whatsappOtp';
import { getMe } from '../../../application/auth/getMe';
import { updatePreferences, changePassword, markReleaseSeen } from '../../../application/settings/settings';
import { DomainError } from '../../../domain/errors';
import { actorOf, OWNER_AGENT, ADMIN } from './common';

/** Refresh token em cookie httpOnly/Secure/SameSite=Strict (path restrito) + cookie CSRF legível (double-submit). */
export function setSessionCookies(ctx: Ctx, d: Deps, sess: IssuedSession) {
  ctx.setCookie('rf_refresh', sess.refreshToken, { httpOnly: true, maxAge: d.config.refreshTtlSec, path: '/api/v1/auth' });
  ctx.setCookie('rf_csrf', sess.csrfToken, { httpOnly: false, maxAge: d.config.refreshTtlSec, path: '/' });
  return { accessToken: sess.accessToken, expiresIn: sess.expiresIn, user: sess.user, csrfToken: sess.csrfToken };
}
/** Resultado do login: com 2FA devolve só o desafio (sem cookies); sem 2FA abre a sessão. */
function loginResponse(ctx: Ctx, d: Deps, r: LoginOutcome) {
  if (r.kind === 'mfa') return { mfaRequired: true, mfaToken: r.mfaToken };
  return { ...setSessionCookies(ctx, d, r.session), ...(r.mfaSetupRequired ? { mfaSetupRequired: true } : {}) };
}
const meta = (ctx: Ctx) => ({ ip: ctx.ip, userAgent: ctx.headers['user-agent'] ?? null });
const CAPTCHA = { captcha: s.optional(s.string({ max: 4000, trim: false })) };
function clearSessionCookies(ctx: Ctx) {
  ctx.setCookie('rf_refresh', '', { httpOnly: true, maxAge: 0, path: '/api/v1/auth' });
  ctx.setCookie('rf_csrf', '', { httpOnly: false, maxAge: 0, path: '/' });
}

export function authRoutes(r: Router, d: Deps) {
  r.post('/auth/register', async (ctx) => {
    const b = parse(s.object({ storeName: s.string({ min: 2, max: 80 }), ownerName: s.string({ min: 2, max: 80 }), email: s.email(), phone: s.string({ min: 8, max: 25 }), password: s.string({ min: 8, max: 128, trim: false }), segment: s.optional(s.string({ max: 60 })), city: s.optional(s.string({ max: 80 })), acceptTerms: s.boolean(), ref: s.optional(s.string({ max: 40 })) , ...CAPTCHA }), ctx.body);
    enforceCaptcha(d, ctx.ip, (b as any).captcha, 'register');
    const { captcha: _c, ...input } = b as any;
    const sess = await registerTenant(d, { ...input, ref: input.ref ?? ctx.cookies.rf_ref ?? null }, ctx.ip);
    d.repos.security.tagSession(createHash('sha256').update(sess.refreshToken).digest('hex'), ctx.ip, ctx.headers['user-agent'] ?? null, false);
    ctx.res.statusCode = 201;
    return setSessionCookies(ctx, d, sess);
  }, { auth: 'none', rateLimit: 'register' });

  r.post('/auth/login', async (ctx) => {
    const b = parse(s.object({ email: s.email(), password: s.string({ min: 1, max: 128, trim: false }), ...CAPTCHA }), ctx.body);
    enforceCaptcha(d, ctx.ip, b.captcha, 'login');
    const u = await authenticate(d, b.email, b.password, ctx.ip);
    return loginResponse(ctx, d, completeLogin(d, u, meta(ctx), 'password'));
  }, { auth: 'none', rateLimit: 'login' });

  r.post('/auth/refresh', (ctx) => {
    // double-submit: header deve bater com o cookie E com o hash guardado na sessão
    const header = ctx.headers['x-csrf-token'];
    if (!header || header !== ctx.cookies.rf_csrf) throw new DomainError('FORBIDDEN', 'Token CSRF ausente ou divergente');
    try { return setSessionCookies(ctx, d, rotateSession(d, ctx.cookies.rf_refresh, header, ctx.ip)); }
    catch (e) { if (e instanceof DomainError && e.code === 'UNAUTHORIZED') clearSessionCookies(ctx); throw e; }
  }, { auth: 'none', rateLimit: 'refresh' });

  r.post('/auth/logout', (ctx) => {
    revokeByRefresh(d, ctx.cookies.rf_refresh);
    clearSessionCookies(ctx);
    return { ok: true };
  }, { auth: 'none' });

  r.post('/auth/otp/whatsapp', async (ctx) => {
    const b = parse(s.object({ phone: s.string({ min: 8, max: 25 }), code: s.optional(s.string({ pattern: /^\d{6}$/ })), ...CAPTCHA }), ctx.body);
    if (b.code) return loginResponse(ctx, d, completeLogin(d, verifyOtpUser(d, b.phone, b.code), meta(ctx), 'whatsapp'));
    enforceCaptcha(d, ctx.ip, b.captcha, 'otp');
    return requestOtp(d, b.phone);
  }, { auth: 'none', rateLimit: 'otp' });

  r.get('/auth/captcha', (ctx) => captchaFor(d, ctx.ip, String(ctx.query.get('for') ?? 'login')), { auth: 'none', rateLimit: 'refresh' });
  r.post('/auth/mfa', (ctx) => {
    const b = parse(s.object({ mfaToken: s.string({ min: 10, max: 100 }), code: s.string({ min: 6, max: 20 }) }), ctx.body);
    return setSessionCookies(ctx, d, verifyMfaLogin(d, b.mfaToken, b.code, meta(ctx)));
  }, { auth: 'none', rateLimit: 'login' });

  r.get('/me', (ctx) => getMe(d, actorOf(ctx)), { roles: [...OWNER_AGENT, ...ADMIN] });
  r.put('/me/preferences', (ctx) => {
    const b = parse(s.object({ theme: s.optional(s.enum(['escuro', 'claro'] as const)), notifications: s.optional(s.record(s.boolean())), name: s.optional(s.string({ min: 2, max: 80 })) }), ctx.body);
    return updatePreferences(d, actorOf(ctx), b);
  }, { roles: [...OWNER_AGENT, ...ADMIN] });
  r.put('/me/password', async (ctx) => {
    const b = parse(s.object({ current: s.string({ max: 128, trim: false }), next: s.string({ min: 8, max: 128, trim: false }) }), ctx.body);
    const res = await changePassword(d, actorOf(ctx), b.current, b.next);
    clearSessionCookies(ctx);
    return res;
  }, { roles: [...OWNER_AGENT, ...ADMIN] });
  r.post('/me/release-seen', (ctx) => {
    const b = parse(s.object({ version: s.string({ min: 5, max: 20 }) }), ctx.body);
    return markReleaseSeen(d, actorOf(ctx), b.version);
  }, { roles: [...OWNER_AGENT, ...ADMIN] });

  // Login automático para QA visual — a rota só existe quando NODE_ENV=test.
  if (d.config.env === 'test') {
    r.post('/auth/qa-login', (ctx) => {
      const b = parse(s.object({ role: s.enum(['owner', 'admin', 'agent', 'onboarding'] as const) }), ctx.body);
      const email = b.role === 'admin' ? 'admin@recuperafone.com' : b.role === 'agent' ? 'bia@lojaaurora.com.br' : b.role === 'onboarding' ? 'onboarding@lojaaurora.com.br' : 'larissa@lojaaurora.com.br';
      const u = d.repos.users.getByEmail(email);
      if (!u) throw new DomainError('NOT_FOUND', 'Usuário de QA não encontrado (rode o seed)');
      return setSessionCookies(ctx, d, issueSession(d, u));
    }, { auth: 'none' });
  }
}
