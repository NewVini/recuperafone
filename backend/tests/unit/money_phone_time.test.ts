import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBRL, formatBRLShort, parseBRL, formatBRLCompact } from '../../src/domain/money';
import { normalizeE164, formatIntl, formatLocal, maskPhone, initials } from '../../src/domain/phone';
import { relativeShort, lastInteractionLabel, dayLabel, hhmm, TIME } from '../../src/domain/time';

test('dinheiro', () => {
  assert.equal(formatBRL(34990), 'R$ 349,90'); assert.equal(formatBRL(123456789), 'R$ 1.234.567,89');
  assert.equal(formatBRLShort(1842000), 'R$ 18.420'); assert.equal(parseBRL('R$ 1.349,90'), 134990); assert.equal(parseBRL('349.90'), 34990);
  assert.equal(parseBRL('R$ 500'), 50000); assert.equal(formatBRLCompact(192000000), 'R$ 1,92 mi');
});
test('telefone', () => {
  assert.equal(normalizeE164('5585988124471@s.whatsapp.net'), '+5585988124471');
  assert.equal(normalizeE164('(85) 98812-4471'), '+5585988124471');
  assert.equal(normalizeE164('123'), null);
  assert.equal(formatIntl('+5585988124471'), '+55 85 98812-4471');
  assert.equal(formatLocal('+5585988124471'), '(85) 98812-4471');
  assert.ok(!maskPhone('+5585988124471').includes('98812'));
  assert.equal(initials('Carla Mendes'), 'CM'); assert.equal(initials('Ana Maria Ribeiro'), 'AR');
});
test('tempo relativo', () => {
  const now = Date.parse('2026-11-20T17:05:00Z');
  assert.equal(relativeShort(now - 30_000, now), 'agora'); assert.equal(relativeShort(now - 2 * TIME.MIN, now), '2 min');
  assert.equal(relativeShort(now - 65 * TIME.MIN, now), '1 h'); assert.equal(relativeShort(now - 34 * TIME.DAY, now), '34 d');
  assert.equal(lastInteractionLabel(now - 32 * TIME.MIN, now), 'Há 32 min');
  assert.equal(lastInteractionLabel(Date.parse('2026-11-20T14:03:00Z'), now), 'Hoje, 11:03');
  assert.equal(lastInteractionLabel(now - TIME.DAY, now), 'Ontem');
  assert.equal(dayLabel(Date.parse('2026-11-19T22:42:00Z'), now), 'Ontem');
  assert.equal(hhmm(Date.parse('2026-11-19T22:42:00Z')), '19:42');
});
