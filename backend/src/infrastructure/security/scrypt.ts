import { scrypt as scryptCb, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '../../ports';

/** scrypt com salt por usuário. Formato: scrypt$N$r$p$salt$hash (base64url). */
const N = 1 << 15, R = 8, P = 1, KEYLEN = 64;
const MAXMEM = 128 * N * R * 2;

function derive(pw: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((res, rej) => scryptCb(pw.normalize('NFKC'), salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (e, k) => (e ? rej(e) : res(k))));
}

export class ScryptPasswordHasher implements PasswordHasher {
  constructor(private readonly n = N) {}
  async hash(pw: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(pw, salt, this.n, R, P);
    return `scrypt$${this.n}$${R}$${P}$${salt.toString('base64url')}$${key.toString('base64url')}`;
  }
  async verify(pw: string, stored: string): Promise<boolean> {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, n, r, p, salt, hash] = parts;
    const expected = Buffer.from(hash, 'base64url');
    const key = await derive(pw, Buffer.from(salt, 'base64url'), Number(n), Number(r), Number(p));
    return key.length === expected.length && timingSafeEqual(key, expected);
  }
}

export { passwordPolicyError } from '../../domain/password';
