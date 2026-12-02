import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transition, canTransition, isRecoveredSale } from '../../src/domain/recovery';
import { DomainError } from '../../src/domain/errors';

test('none → in_recovery é permitido', () => {
  assert.equal(transition('none', 'in_recovery', { everInRecovery: false }), 'in_recovery');
});
test('in_recovery → recovered é permitido', () => {
  assert.equal(transition('in_recovery', 'recovered', { everInRecovery: true }), 'recovered');
});
test('none → recovered: venda direta fecha a conversa como ganha (recuperada só se passou por recuperação)', () => {
  assert.equal(transition('none', 'recovered', { everInRecovery: true }), 'recovered');
  assert.equal(transition('none', 'recovered', { everInRecovery: false }), 'recovered');
  assert.throws(() => transition('recovered', 'recovered', { everInRecovery: true }), (e: any) => e instanceof DomainError && e.code === 'INVALID_TRANSITION');
});
test('recovered é final para nova recuperação e não volta para none', () => {
  assert.equal(canTransition('recovered', 'in_recovery', { everInRecovery: true }), false);
  assert.equal(canTransition('recovered', 'recovered', { everInRecovery: true }), false);
  assert.equal(canTransition('in_recovery', 'none', { everInRecovery: true }), false);
  assert.equal(canTransition('in_recovery', 'in_recovery', { everInRecovery: true }), false);
});
test('venda em conversa que nunca esteve em recuperação é venda comum', () => {
  assert.equal(isRecoveredSale('none', { everInRecovery: false }), false);
  assert.equal(isRecoveredSale('in_recovery', { everInRecovery: true }), true);
  assert.equal(isRecoveredSale('none', { everInRecovery: true }), true);
});
