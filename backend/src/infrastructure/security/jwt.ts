import { createHmac, timingSafeEqual } from 'node:crypto';
import type { TokenClaims, TokenService, Clock } from '../../ports';
import { DomainError } from '../../domain/errors';

/** JWT HS256 com node:crypto. Valida alg, typ, exp, nbf/iat, iss e aud. */
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

export class HmacJwtService implements TokenService {
  constructor(private readonly secret: string, private readonly clock: Clock, private readonly iss = 'recuperafone', private readonly aud = 'recuperafone-app') {
    if (!secret || secret.length < 32) throw new Error('JWT_SECRET precisa de pelo menos 32 caracteres');
  }
  sign(claims: Omit<TokenClaims, 'iat' | 'exp' | 'iss' | 'aud'>, ttlSec: number): string {
    const iat = Math.floor(this.clock.now() / 1000);
    const head = b64({ alg: 'HS256', typ: 'JWT' });
    const body = b64({ ...claims, iat, exp: iat + ttlSec, iss: this.iss, aud: this.aud });
    const sig = createHmac('sha256', this.secret).update(`${head}.${body}`).digest('base64url');
    return `${head}.${body}.${sig}`;
  }
  verify(token: string): TokenClaims {
    const fail = (m: string) => new DomainError('UNAUTHORIZED', m);
    if (typeof token !== 'string') throw fail('Token ausente');
    const parts = token.split('.');
    if (parts.length !== 3) throw fail('Token malformado');
    const [h, b, s] = parts;
    let header: any, body: any;
    try { header = JSON.parse(Buffer.from(h, 'base64url').toString()); body = JSON.parse(Buffer.from(b, 'base64url').toString()); } catch { throw fail('Token malformado'); }
    if (header.alg !== 'HS256' || (header.typ && header.typ !== 'JWT')) throw fail('Algoritmo não permitido');
    const expected = createHmac('sha256', this.secret).update(`${h}.${b}`).digest();
    const got = Buffer.from(s, 'base64url');
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) throw fail('Assinatura inválida');
    const now = Math.floor(this.clock.now() / 1000);
    if (typeof body.exp !== 'number' || body.exp <= now) throw fail('Token expirado');
    if (typeof body.iat === 'number' && body.iat > now + 60) throw fail('Token emitido no futuro');
    if (body.iss !== this.iss) throw fail('Emissor inválido');
    if (body.aud !== this.aud) throw fail('Audiência inválida');
    return body as TokenClaims;
  }
}
