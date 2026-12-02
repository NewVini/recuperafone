import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { DomainError } from '../../domain/errors';

/**
 * Assinatura de webhooks: HMAC-SHA256 sobre `${timestamp}.${rawBody}`.
 * Header: x-signature: t=<unix>,v1=<hex>. Janela anti-replay de 5 minutos + nonce (assinatura) único.
 */
export const REPLAY_WINDOW_SEC = 300;

export function signPayload(secret: string, rawBody: string, tsSec: number): string {
  const v1 = createHmac('sha256', secret).update(`${tsSec}.${rawBody}`).digest('hex');
  return `t=${tsSec},v1=${v1}`;
}

export function verifySignature(secret: string, rawBody: string, header: string | undefined, nowMs: number, seen?: (nonce: string) => boolean): { nonce: string; ts: number } {
  if (!header) throw new DomainError('BAD_SIGNATURE', 'Assinatura ausente');
  const parts = Object.fromEntries(header.split(',').map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()]; }));
  const ts = Number(parts.t);
  if (!Number.isFinite(ts) || !parts.v1 || !/^[0-9a-f]{64}$/i.test(parts.v1)) throw new DomainError('BAD_SIGNATURE', 'Assinatura malformada');
  if (Math.abs(nowMs / 1000 - ts) > REPLAY_WINDOW_SEC) throw new DomainError('REPLAY', 'Timestamp fora da janela de 5 minutos');
  const expected = createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest();
  const got = Buffer.from(parts.v1, 'hex');
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) throw new DomainError('BAD_SIGNATURE', 'Assinatura inválida');
  const nonce = parts.v1;
  if (seen && seen(nonce)) throw new DomainError('REPLAY', 'Webhook repetido');
  return { nonce, ts };
}

export function safeEqualStr(a: string, b: string): boolean {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb) && String(a).length === String(b).length;
}

export function sha256(s: string): string { return createHash('sha256').update(s).digest('hex'); }
export function hmacHex(secret: string, s: string): string { return createHmac('sha256', secret).update(s).digest('hex'); }
