import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Verificação em 2 etapas por app autenticador (TOTP, RFC 6238: Google Authenticator, Authy, 1Password…).
 * Segredo de 160 bits em base32; código de 6 dígitos a cada 30 s; aceita ±1 passo de relógio; um código usado não vale
 * de novo (guarda o último passo aceito).
 */
const ALPH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Uint8Array): string {
  let bits = 0; let value = 0; let out = '';
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += ALPH[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPH[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(s: string): Buffer {
  const clean = String(s).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0; let value = 0; const out: number[] = [];
  for (const ch of clean) {
    const i = ALPH.indexOf(ch); if (i < 0) throw new Error('base32 inválido');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(randomBytes(20));

export function hotp(key: Buffer, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', key).update(msg).digest();
  const off = mac[mac.length - 1] & 0xf;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

export const totpStep = (nowMs: number, period = 30) => Math.floor(nowMs / 1000 / period);

/** Passo aceito (para gravar e impedir reuso) ou null. */
export function verifyTotp(secretB32: string, code: string, nowMs: number, lastStep = 0, window = 1): number | null {
  const c = String(code ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return null;
  const key = base32Decode(secretB32); const now = totpStep(nowMs);
  for (let w = -window; w <= window; w++) {
    const step = now + w;
    if (step <= lastStep) continue;
    const a = Buffer.from(hotp(key, step)); const b = Buffer.from(c);
    if (timingSafeEqual(a, b)) return step;
  }
  return null;
}

export const otpauthUri = (issuer: string, account: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

/** Códigos de recuperação (uso único) no formato xxxx-xxxx. */
export function recoveryCodes(n = 10): string[] {
  return Array.from({ length: n }, () => { const s = base32Encode(randomBytes(5)).toLowerCase().slice(0, 8); return `${s.slice(0, 4)}-${s.slice(4)}`; });
}
