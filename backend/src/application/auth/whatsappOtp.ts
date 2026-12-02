import { randomInt, createHash, timingSafeEqual } from 'node:crypto';
import type { Deps } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { normalizeE164 } from '../../domain/phone';
import { issueSession } from './session';

const h = (s: string) => createHash('sha256').update(s).digest('hex');
export const PLATFORM_INSTANCE = 'recuperafone-plataforma';

/** Pede um código de acesso pelo WhatsApp. Sempre responde igual (não revela se o número existe). */
export async function requestOtp(d: Deps, rawPhone: string) {
  const phone = normalizeE164(rawPhone);
  if (!phone) throw invalid('Telefone inválido');
  const u = d.repos.users.getByPhone(phone);
  if (u) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const now = d.clock.now();
    d.repos.otps.insert({ id: d.ids.next('otp'), phone, codeHash: h(`${phone}:${code}`), expiresAt: now + 5 * 60_000, createdAt: now });
    try { await d.whatsapp.sendText(PLATFORM_INSTANCE, phone, `Seu código de acesso ao Recuperafone é ${code}. Ele expira em 5 minutos.`); }
    catch (e) { d.logger.warn('otp send failed', { err: String(e) }); }
  }
  return { sent: true };
}

export function verifyOtpUser(d: Deps, rawPhone: string, code: string) {
  const phone = normalizeE164(rawPhone);
  if (!phone || !/^\d{6}$/.test(String(code))) throw new DomainError('UNAUTHORIZED', 'Código inválido');
  const o = d.repos.otps.latest(phone);
  const now = d.clock.now();
  if (!o || o.usedAt || o.expiresAt <= now || o.attempts >= 5) throw new DomainError('UNAUTHORIZED', 'Código inválido ou expirado');
  d.repos.otps.bump(o.id);
  const a = Buffer.from(h(`${phone}:${code}`)); const b = Buffer.from(o.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new DomainError('UNAUTHORIZED', 'Código inválido ou expirado');
  d.repos.otps.markUsed(o.id, now);
  const u = d.repos.users.getByPhone(phone);
  if (!u) throw new DomainError('UNAUTHORIZED', 'Código inválido ou expirado');
  return u;
}
export function verifyOtp(d: Deps, rawPhone: string, code: string) { return issueSession(d, verifyOtpUser(d, rawPhone, code)); }
