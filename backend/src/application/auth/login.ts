import type { Deps } from '../shared';
import { audit } from '../shared';
import { DomainError } from '../../domain/errors';
import { issueSession } from './session';

const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
// hash fixo para equalizar o tempo de resposta quando o e-mail não existe
const DUMMY = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86);

/** Confere e-mail e senha (com trava por tentativas). Devolve o usuário; quem chama decide 2FA e sessão. */
export async function authenticate(d: Deps, email: string, password: string, ip?: string | null) {
  const u = d.repos.users.getByEmail(String(email ?? '').trim().toLowerCase());
  const now = d.clock.now();
  if (u?.lockedUntil && u.lockedUntil > now) {
    throw new DomainError('LOCKED', 'Conta bloqueada temporariamente após várias tentativas. Tente de novo em alguns minutos.', { retryAfterSec: Math.ceil((u.lockedUntil - now) / 1000) });
  }
  const ok = await d.hasher.verify(String(password ?? ''), u?.passwordHash ?? DUMMY);
  if (!u || !ok) {
    if (u) {
      u.failedLogins += 1;
      if (u.failedLogins >= MAX_FAILURES) {
        u.lockedUntil = now + LOCK_MS; u.failedLogins = 0;
        audit(d, { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name, ip }, 'auth.locked', u.id);
        d.guard?.record('auth.locked', { ip, userId: u.id, email: u.email });
      }
      d.repos.users.update(u);
    }
    d.guard?.record('auth.failed', { ip, userId: u?.id ?? null, email: String(email ?? '').trim().toLowerCase().slice(0, 120), detail: { known: !!u } });
    throw new DomainError('UNAUTHORIZED', 'E-mail ou senha incorretos');
  }
  if (u.tenantId) {
    const t = d.repos.tenants.get(u.tenantId);
    if (t?.status === 'suspended') throw new DomainError('SUSPENDED', 'Loja suspensa. Fale com o suporte.');
  }
  u.failedLogins = 0; u.lockedUntil = null; d.repos.users.update(u);
  audit(d, { userId: u.id, tenantId: u.tenantId, role: u.role, name: u.name, ip }, 'auth.login', u.id);
  return u;
}

/** Login direto (sem a etapa de 2FA): usado por testes e integrações internas. */
export async function login(d: Deps, email: string, password: string, ip?: string | null) {
  return issueSession(d, await authenticate(d, email, password, ip));
}
