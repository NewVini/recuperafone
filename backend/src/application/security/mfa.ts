import { createHash, timingSafeEqual } from 'node:crypto';
import type { Deps, Actor } from '../shared';
import { audit } from '../shared';
import type * as E from '../../domain/entities';
import { DomainError, invalid } from '../../domain/errors';
import { issueSession, type IssuedSession } from '../auth/session';
import { newTotpSecret, otpauthUri, recoveryCodes, verifyTotp } from '../../infrastructure/security/totp';
import { qrDataUri } from '../../infrastructure/security/qr';

/**
 * Login seguro em uma etapa só para quem não tem 2FA; com 2FA, a senha (ou o código do WhatsApp) só abre o desafio
 * do app autenticador. Conta desativada não entra. CAPTCHA exigido conforme o modo escolhido no painel.
 */
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export type LoginMeta = { ip: string | null; userAgent: string | null };
export type LoginOutcome = { kind: 'mfa'; mfaToken: string } | { kind: 'session'; session: IssuedSession & { sessionId: string }; mfaSetupRequired: boolean };

/** CAPTCHA: adaptativo (cadastro e código do WhatsApp sempre; login só depois de falhas), sempre, ou desligado. */
export function enforceCaptcha(d: Deps, ip: string, payload: unknown, kind: 'login' | 'register' | 'otp' | 'mfa') {
  const g = d.guard; if (!g) return;
  const s = g.settings();
  if (s.captchaMode === 'off' && !s.lockdown) return;
  const need = s.lockdown || s.captchaMode === 'always' || kind === 'register' || kind === 'otp' || (kind === 'login' && g.recentFailures(ip) >= 2);
  if (!need) return;
  if (!payload) throw new DomainError('VALIDATION', 'Confirme que você não é um robô.', { captcha: true });
  if (!g.captchaVerify(payload)) {
    g.record('captcha.failed', { ip, detail: { kind } });
    throw new DomainError('VALIDATION', 'A verificação anti-robô expirou. Tente de novo.', { captcha: true });
  }
}
/** GET /auth/captcha — o front resolve em segundo plano; `required` diz se vai ser cobrado agora. */
export function captchaFor(d: Deps, ip: string, kind: string) {
  const g = d.guard;
  if (!g) return { required: false };
  const s = g.settings();
  const required = s.lockdown || s.captchaMode === 'always' || (s.captchaMode !== 'off' && (kind === 'register' || kind === 'otp' || g.recentFailures(ip) >= 2));
  return { required, challenge: s.captchaMode === 'off' && !s.lockdown ? null : g.captchaChallenge(s.lockdown || g.recentFailures(ip) >= 4) };
}

export function completeLogin(d: Deps, u: E.User, meta: LoginMeta, via: 'password' | 'whatsapp'): LoginOutcome {
  if (d.repos.security.isDisabled(u.id)) {
    d.guard?.record('auth.disabled', { ip: meta.ip, userId: u.id, email: u.email });
    throw new DomainError('UNAUTHORIZED', 'Conta desativada. Fale com o administrador.');
  }
  const mfa = d.repos.security.getMfa(u.id);
  if (mfa?.enabledAt && d.guard) return { kind: 'mfa', mfaToken: d.guard.startMfa(u.id, meta.ip) };
  return { kind: 'session', session: openSession(d, u, meta, false, via), mfaSetupRequired: u.role === 'platform_admin' && !!d.guard?.settings().requireAdminMfa && !mfa?.enabledAt };
}

function openSession(d: Deps, u: E.User, meta: LoginMeta, withMfa: boolean, via: string) {
  const s = issueSession(d, u);
  d.repos.security.tagSession(sha(s.refreshToken), meta.ip, meta.userAgent, withMfa);
  d.guard?.record(u.role === 'platform_admin' ? 'auth.admin_login' : withMfa ? 'auth.mfa_ok' : 'auth.login', { ip: meta.ip, userId: u.id, email: u.email, detail: { via, mfa: withMfa } });
  return s;
}

/** POST /auth/mfa — segunda etapa: código do app (ou de recuperação). */
export function verifyMfaLogin(d: Deps, token: string, code: string, meta: LoginMeta) {
  const g = d.guard; const p = g?.takeMfa(token);
  if (!g || !p) throw new DomainError('UNAUTHORIZED', 'A verificação expirou. Entre de novo com e-mail e senha.');
  const u = d.repos.users.get(p.userId);
  if (!u || d.repos.security.isDisabled(u.id)) { g.doneMfa(token); throw new DomainError('UNAUTHORIZED', 'Conta indisponível'); }
  const ok = checkCode(d, u.id, code);
  if (!ok) {
    g.failMfa(token);
    g.record('auth.mfa_failed', { ip: meta.ip, userId: u.id, email: u.email });
    throw new DomainError('UNAUTHORIZED', 'Código inválido. Confira o app autenticador.');
  }
  g.doneMfa(token);
  if (ok === 'recovery') g.record('mfa.recovery_used', { ip: meta.ip, userId: u.id, email: u.email });
  audit(d, { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name, ip: meta.ip }, 'auth.login', u.id, { mfa: true });
  return openSession(d, u, meta, true, ok === 'recovery' ? 'recovery' : 'totp');
}

/** Código TOTP (sem reuso) ou um código de recuperação (gasta). */
function checkCode(d: Deps, userId: string, code: string): 'totp' | 'recovery' | null {
  const m = d.repos.security.getMfa(userId);
  if (!m) return null;
  const raw = String(code ?? '').trim().toLowerCase();
  if (/^\d{6}$/.test(raw.replace(/\s/g, ''))) {
    const step = verifyTotp(d.cipher.decrypt(m.secretEnc), raw, d.clock.now(), m.lastStep);
    if (step === null) return null;
    d.repos.security.saveMfa({ ...m, lastStep: step });
    return 'totp';
  }
  const h = sha(raw.replace(/\s/g, ''));
  const idx = m.recovery.findIndex((x) => { const a = Buffer.from(x); const b = Buffer.from(h); return a.length === b.length && timingSafeEqual(a, b); });
  if (idx < 0 || !m.enabledAt) return null;
  d.repos.security.saveMfa({ ...m, recovery: m.recovery.filter((_, i) => i !== idx) });
  return 'recovery';
}

// ---------- gestão pelo próprio usuário (/me/mfa) ----------
export function mfaStatus(d: Deps, actor: Actor) {
  const m = d.repos.security.getMfa(actor.userId);
  return { enabled: !!m?.enabledAt, enabledAt: m?.enabledAt ?? null, recoveryLeft: m?.enabledAt ? m.recovery.length : 0, required: actor.role === 'platform_admin' && !!d.guard?.settings().requireAdminMfa };
}
export function mfaSetup(d: Deps, actor: Actor) {
  const cur = d.repos.security.getMfa(actor.userId);
  if (cur?.enabledAt) throw new DomainError('CONFLICT', 'A verificação em 2 etapas já está ativa.');
  const u = d.repos.users.get(actor.userId)!;
  const secret = newTotpSecret();
  d.repos.security.saveMfa({ userId: u.id, secretEnc: d.cipher.encrypt(secret), enabledAt: null, recovery: [], lastStep: 0, createdAt: d.clock.now() });
  const uri = otpauthUri('Recuperafone', u.email, secret);
  return { secret: secret.replace(/(.{4})/g, '$1 ').trim(), otpauth: uri, qr: qrDataUri(uri) };
}
export function mfaConfirm(d: Deps, actor: Actor, code: string) {
  const m = d.repos.security.getMfa(actor.userId);
  if (!m) throw invalid('Comece a configuração de novo.');
  if (m.enabledAt) throw new DomainError('CONFLICT', 'A verificação em 2 etapas já está ativa.');
  const step = verifyTotp(d.cipher.decrypt(m.secretEnc), code, d.clock.now(), 0);
  if (step === null) throw invalid('Código não confere. Confira se o relógio do celular está certo e use o código atual.');
  const codes = recoveryCodes();
  d.repos.security.saveMfa({ ...m, enabledAt: d.clock.now(), recovery: codes.map((c) => sha(c)), lastStep: step });
  d.guard?.record('mfa.enabled', { ip: actor.ip, userId: actor.userId });
  audit(d, actor, 'security.mfa.enabled', actor.userId);
  return { enabled: true, recoveryCodes: codes };
}
export function mfaDisable(d: Deps, actor: Actor, code: string) {
  const m = d.repos.security.getMfa(actor.userId);
  if (!m?.enabledAt) return { enabled: false };
  if (actor.role === 'platform_admin' && d.guard?.settings().requireAdminMfa) throw new DomainError('FORBIDDEN', 'A 2FA é obrigatória para administradores (painel Segurança → Proteções).');
  if (!checkCode(d, actor.userId, code)) throw invalid('Código inválido.');
  d.repos.security.deleteMfa(actor.userId);
  d.guard?.record('mfa.disabled', { ip: actor.ip, userId: actor.userId });
  audit(d, actor, 'security.mfa.disabled', actor.userId);
  return { enabled: false };
}
export function mfaNewRecovery(d: Deps, actor: Actor, code: string) {
  const m = d.repos.security.getMfa(actor.userId);
  if (!m?.enabledAt) throw invalid('Ative a verificação em 2 etapas primeiro.');
  if (checkCode(d, actor.userId, code) !== 'totp') throw invalid('Use o código atual do app autenticador.');
  const codes = recoveryCodes();
  const fresh = d.repos.security.getMfa(actor.userId)!;
  d.repos.security.saveMfa({ ...fresh, recovery: codes.map((c) => sha(c)) });
  audit(d, actor, 'security.mfa.recovery_regenerated', actor.userId);
  return { recoveryCodes: codes };
}
/** Admin sem 2FA quando ela é obrigatória: só pode usar as rotas para ativá-la. */
export function mfaMissing(d: Deps, u: E.User) {
  return u.role === 'platform_admin' && !!d.guard?.settings().requireAdminMfa && !d.repos.security.getMfa(u.id)?.enabledAt;
}
