import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import type * as E from '../../domain/entities';
import { DomainError } from '../../domain/errors';
import type { Deps } from '../shared';

/** Emissão e rotação de sessões: access JWT (15 min) + refresh opaco (hash no banco) + token CSRF (double-submit). */
const h = (s: string) => createHash('sha256').update(s).digest('hex');

export interface IssuedSession { accessToken: string; refreshToken: string; csrfToken: string; expiresIn: number; user: ReturnType<typeof publicUser> }

export function publicUser(u: E.User) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, tenantId: u.tenantId, theme: u.prefs.theme, title: u.title };
}

export function issueSession(d: Deps, u: E.User, family?: string): IssuedSession & { sessionId: string } {
  const refreshToken = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(24).toString('base64url');
  const sessionId = d.ids.next('ses');
  const now = d.clock.now();
  d.repos.sessions.insert({ id: sessionId, userId: u.id, tokenHash: h(refreshToken), csrfHash: h(csrfToken), family: family ?? d.ids.next('fam'), expiresAt: now + d.config.refreshTtlSec * 1000, createdAt: now });
  const accessToken = d.tokens.sign({ sub: u.id, tid: u.tenantId, role: u.role }, d.config.accessTtlSec);
  return { sessionId, accessToken, refreshToken, csrfToken, expiresIn: d.config.accessTtlSec, user: publicUser(u) };
}

export function rotateSession(d: Deps, refreshToken: string | undefined, csrfToken: string | undefined, ip: string | null = null) {
  if (!refreshToken) throw new DomainError('UNAUTHORIZED', 'Sessão ausente');
  const s = d.repos.sessions.getByHash(h(refreshToken));
  const now = d.clock.now();
  if (!s) throw new DomainError('UNAUTHORIZED', 'Sessão inválida');
  if (s.revokedAt) {
    // Reuso de refresh token já rotacionado: possível roubo → revoga a família inteira.
    d.repos.sessions.revokeFamily(s.family, now);
    d.logger.warn('refresh token reuse detected', { family: s.family });
    d.guard?.record('session.reuse', { ip, userId: s.userId, detail: { family: s.family } });
    throw new DomainError('UNAUTHORIZED', 'Sessão revogada');
  }
  if (s.expiresAt <= now) throw new DomainError('UNAUTHORIZED', 'Sessão expirada');
  const a = Buffer.from(h(csrfToken ?? '')); const b = Buffer.from(s.csrfHash);
  if (!csrfToken || a.length !== b.length || !timingSafeEqual(a, b)) throw new DomainError('FORBIDDEN', 'Token CSRF inválido');
  const u = d.repos.users.get(s.userId);
  if (!u) throw new DomainError('UNAUTHORIZED', 'Usuário removido');
  if (d.repos.security.isDisabled(u.id)) { d.repos.sessions.revokeFamily(s.family, now); throw new DomainError('UNAUTHORIZED', 'Conta desativada'); }
  const next = issueSession(d, u, s.family);
  d.repos.sessions.revoke(s.id, now, next.sessionId);
  // a sessão renovada herda o IP/navegador e se entrou com 2FA
  const prev = d.repos.security.sessionMeta(s.id);
  d.repos.security.tagSession(h(next.refreshToken), ip ?? prev?.ip ?? null, prev?.userAgent ?? null, !!prev?.mfa);
  return next;
}

export function revokeByRefresh(d: Deps, refreshToken: string | undefined) {
  if (!refreshToken) return;
  const s = d.repos.sessions.getByHash(h(refreshToken));
  if (s) d.repos.sessions.revoke(s.id, d.clock.now());
}
