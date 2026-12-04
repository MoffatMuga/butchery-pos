import assert from 'node:assert/strict';
import { test } from 'node:test';
import { outcomeOf } from '../src/pesapal/pesapal.client';

test('Pesapal status codes map to payment outcomes', () => {
  assert.equal(outcomeOf(1), 'SUCCESS');
  assert.equal(outcomeOf(2), 'FAILED');
  assert.equal(outcomeOf(3), 'FAILED');
  assert.equal(outcomeOf(0), 'PENDING');
  assert.equal(outcomeOf(null), 'PENDING');
  assert.equal(outcomeOf(undefined), 'PENDING');
});
