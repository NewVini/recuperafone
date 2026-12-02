import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import type { SecretCipher } from '../../ports';

/** Segredos em repouso com AES-256-GCM. Formato: v1.iv.tag.ciphertext (base64url). */
export class AesGcmCipher implements SecretCipher {
  private readonly key: Buffer;
  constructor(masterKey: string) {
    if (!masterKey || masterKey.length < 32) throw new Error('MASTER_KEY precisa de pelo menos 32 caracteres');
    // Aceita 32 bytes em hex/base64 ou deriva via SHA-256 de uma frase longa.
    const hex = /^[0-9a-f]{64}$/i.test(masterKey) ? Buffer.from(masterKey, 'hex') : null;
    this.key = hex ?? createHash('sha256').update(masterKey).digest();
  }
  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
    return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
  }
  decrypt(enc: string): string {
    const [v, iv, tag, ct] = enc.split('.');
    if (v !== 'v1' || !iv || !tag || ct === undefined) throw new Error('Segredo cifrado inválido');
    const d = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64url'));
    d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8');
  }
}

export function last4(secret: string): string { return '****' + secret.slice(-4); }
