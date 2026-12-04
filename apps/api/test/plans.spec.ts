import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthlyPrice, quote } from '../src/common/plans';

test('monthly prices by branch count', () => {
  assert.equal(monthlyPrice(1), 499);
  assert.equal(monthlyPrice(2), 799);
  assert.equal(monthlyPrice(3), 999);
  assert.equal(monthlyPrice(4), 1249);
  assert.equal(monthlyPrice(0), 499);
});

test('a year costs ten months', () => {
  assert.deepEqual(quote(1, 'YEARLY'), { amount: 4990, days: 365, branches: 1 });
  assert.deepEqual(quote(2, 'MONTHLY'), { amount: 799, days: 30, branches: 2 });
  assert.equal(quote(3, 'YEARLY').amount, 9990);
});
