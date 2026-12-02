import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideLead, invoiceAmount } from '../../src/domain/leadMeter';

test('conta número novo e não reconta o mesmo número no mês', () => {
  const a = decideLead({ alreadyCountedThisMonth: false, usedThisMonth: 742, cap: 1000, policy: 'charge_extra', extraCents: 35 });
  assert.equal(a.countAsNewLead, true); assert.equal(a.usedAfter, 743); assert.equal(a.aiAllowed, true); assert.equal(a.extraChargeCents, 0);
  const b = decideLead({ alreadyCountedThisMonth: true, usedThisMonth: 743, cap: 1000, policy: 'charge_extra', extraCents: 35 });
  assert.equal(b.countAsNewLead, false); assert.equal(b.usedAfter, 743);
});
test('excedente: cobra extra ou pausa a IA', () => {
  const c = decideLead({ alreadyCountedThisMonth: false, usedThisMonth: 1000, cap: 1000, policy: 'charge_extra', extraCents: 35 });
  assert.equal(c.overCap, true); assert.equal(c.aiAllowed, true); assert.equal(c.extraChargeCents, 35);
  const p = decideLead({ alreadyCountedThisMonth: false, usedThisMonth: 1000, cap: 1000, policy: 'pause_ai', extraCents: 35 });
  assert.equal(p.aiAllowed, false); assert.equal(p.extraChargeCents, 0);
});
test('aviso de 90% dispara uma vez', () => {
  assert.equal(decideLead({ alreadyCountedThisMonth: false, usedThisMonth: 899, cap: 1000, policy: 'charge_extra', extraCents: 35 }).warn90, true);
  assert.equal(decideLead({ alreadyCountedThisMonth: false, usedThisMonth: 900, cap: 1000, policy: 'charge_extra', extraCents: 35 }).warn90, false);
});
test('valor da fatura com excedente', () => {
  assert.equal(invoiceAmount(24700, 1010, 1000, 35, 'charge_extra'), 24700 + 350);
  assert.equal(invoiceAmount(24700, 1010, 1000, 35, 'pause_ai'), 24700);
  assert.equal(invoiceAmount(24700, 500, 1000, 35, 'charge_extra'), 24700);
});
