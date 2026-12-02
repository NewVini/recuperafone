import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScryptPasswordHasher, passwordPolicyError } from '../../src/infrastructure/security/scrypt';
import { HmacJwtService } from '../../src/infrastructure/security/jwt';
import { AesGcmCipher, last4 } from '../../src/infrastructure/security/aesgcm';
import { signPayload, verifySignature } from '../../src/infrastructure/security/hmac';
import { SlidingWindowRateLimiter, FailureLockout } from '../../src/infrastructure/security/rateLimit';
import { createHmac } from 'node:crypto';

const SECRET = 'x'.repeat(48);

test('scrypt: hash com salt único e verificação', async () => {
  const h = new ScryptPasswordHasher(1 << 14);
  const a = await h.hash('Recupera@2026'); const b = await h.hash('Recupera@2026');
  assert.notEqual(a, b); assert.match(a, /^scrypt\$16384\$8\$1\$/);
  assert.equal(await h.verify('Recupera@2026', a), true);
  assert.equal(await h.verify('recupera@2026', a), false);
  assert.equal(await h.verify('x', 'lixo'), false);
  assert.ok(passwordPolicyError('fraca')); assert.equal(passwordPolicyError('Forte1234'), null);
});

test('jwt: assina, verifica e rejeita alg/exp/iss/aud/assinatura inválidos', () => {
  let now = Date.parse('2026-11-20T17:00:00Z');
  const clock = { now: () => now };
  const j = new HmacJwtService(SECRET, clock);
  const t = j.sign({ sub: 'u1', tid: 't1', role: 'owner' }, 900);
  assert.equal(j.verify(t).sub, 'u1');
  const [h, b] = t.split('.');
  // alg none
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + b + '.';
  assert.throws(() => j.verify(none), /Algoritmo|malformado/);
  // payload adulterado
  const body = JSON.parse(Buffer.from(b, 'base64url').toString()); body.role = 'platform_admin';
  assert.throws(() => j.verify(`${h}.${Buffer.from(JSON.stringify(body)).toString('base64url')}.${t.split('.')[2]}`), /Assinatura/);
  // iss/aud errados, assinados com o mesmo segredo
  const forge = (patch: any) => { const bb = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b, 'base64url').toString()), ...patch })).toString('base64url'); return `${h}.${bb}.${createHmac('sha256', SECRET).update(`${h}.${bb}`).digest('base64url')}`; };
  assert.throws(() => j.verify(forge({ iss: 'outro' })), /Emissor/);
  assert.throws(() => j.verify(forge({ aud: 'outra' })), /Audiência/);
  // expirado
  now += 901_000; assert.throws(() => j.verify(t), /expirado/);
  assert.throws(() => new HmacJwtService('curto', clock));
});

test('aes-256-gcm: cifra, decifra e detecta adulteração', () => {
  const c = new AesGcmCipher('m'.repeat(40));
  const e = c.encrypt('AIzaSy-chave-secreta-1234');
  assert.notEqual(e, c.encrypt('AIzaSy-chave-secreta-1234'));
  assert.equal(c.decrypt(e), 'AIzaSy-chave-secreta-1234');
  const parts = e.split('.'); parts[3] = Buffer.from('xx' + Buffer.from(parts[3], 'base64url').toString('latin1')).toString('base64url');
  assert.throws(() => c.decrypt(parts.join('.')));
  assert.throws(() => new AesGcmCipher('m'.repeat(40)).decrypt(new AesGcmCipher('n'.repeat(40)).encrypt('x')));
  assert.equal(last4('abcdef1234'), '****1234');
});

test('hmac de webhook com janela anti-replay e nonce', () => {
  const now = Date.parse('2026-11-20T17:00:00Z');
  const body = '{"a":1}';
  const sig = signPayload('segredo', body, Math.floor(now / 1000));
  assert.ok(verifySignature('segredo', body, sig, now).nonce);
  assert.throws(() => verifySignature('segredo', body + ' ', sig, now), /inválida/);
  assert.throws(() => verifySignature('outro', body, sig, now), /inválida/);
  assert.throws(() => verifySignature('segredo', body, sig, now + 301_000), /janela/);
  assert.throws(() => verifySignature('segredo', body, undefined, now), /ausente/);
  const seen = new Set<string>();
  const check = (n: string) => { const s = seen.has(n); seen.add(n); return s; };
  verifySignature('segredo', body, sig, now, check);
  assert.throws(() => verifySignature('segredo', body, sig, now, check), /repetido/);
});

test('rate limit por janela deslizante e bloqueio após 5 falhas', () => {
  let now = 0; const rl = new SlidingWindowRateLimiter(3, 1000, () => now);
  assert.equal(rl.hit('k').allowed, true); rl.hit('k'); rl.hit('k');
  assert.equal(rl.hit('k').allowed, false);
  now = 1001; assert.equal(rl.hit('k').allowed, true);
  const lo = new FailureLockout(5, 60_000, 900_000, () => now);
  for (let i = 0; i < 4; i++) assert.equal(lo.fail('u').locked, false);
  assert.equal(lo.fail('u').locked, true);
  assert.ok(lo.isLocked('u') > 0);
  now += 900_001; assert.equal(lo.isLocked('u'), 0);
});
