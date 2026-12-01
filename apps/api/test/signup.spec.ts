import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, extendedUntil, GRACE_DAYS, subscriptionOf, TRIAL_DAYS } from '../src/common/subscription';
import { PASSWORD_RE, passwordProblem } from '../src/common/password';
import { STARTER_PRODUCTS } from '../src/common/starter-products';

const now = new Date('2026-11-28T09:00:00Z');

test('an admin-made account has no dates and is never locked', () => {
  assert.equal(subscriptionOf({ trialEndsAt: null, paidUntil: null }, now).state, 'UNLIMITED');
});

test('a new signup is on trial for 14 days', () => {
  const s = subscriptionOf({ trialEndsAt: addDays(now, TRIAL_DAYS), paidUntil: null }, now);
  assert.equal(s.state, 'TRIAL');
  assert.equal(s.daysLeft, 14);
});

test('after the trial there are 7 grace days, then it is read-only', () => {
  const ended = addDays(now, -1);
  assert.equal(subscriptionOf({ trialEndsAt: ended, paidUntil: null }, now).state, 'GRACE');
  assert.equal(subscriptionOf({ trialEndsAt: addDays(now, -GRACE_DAYS - 1), paidUntil: null }, now).state, 'EXPIRED');
});

test('paying makes it ACTIVE, and the later date wins', () => {
  const s = subscriptionOf({ trialEndsAt: addDays(now, -20), paidUntil: addDays(now, 10) }, now);
  assert.equal(s.state, 'ACTIVE');
  assert.equal(s.daysLeft, 10);
  assert.equal(subscriptionOf({ trialEndsAt: addDays(now, 5), paidUntil: addDays(now, 2) }, now).state, 'TRIAL');
});

test('renewing adds to what is left, or starts from today if it already ended', () => {
  assert.equal(extendedUntil({ trialEndsAt: addDays(now, 5), paidUntil: null }, 30, now).toISOString(), addDays(now, 35).toISOString());
  assert.equal(extendedUntil({ trialEndsAt: addDays(now, -50), paidUntil: null }, 30, now).toISOString(), addDays(now, 30).toISOString());
});

test('password rules', () => {
  assert.ok(PASSWORD_RE.test('Karibu2026'));
  assert.ok(!PASSWORD_RE.test('short1'));
  assert.ok(!PASSWORD_RE.test('onlyletters'));
  assert.ok(!PASSWORD_RE.test('12345678'));
  assert.ok(!PASSWORD_RE.test('a1' + 'x'.repeat(80)));
  assert.ok(passwordProblem('password123'));
  assert.ok(passwordProblem('0712345678', '254712345678'));
  assert.equal(passwordProblem('Karibu2026', '254712345678'), null);
});

test('every shop type has starters except OTHER and GAS (owners add their own brands), and names are unique', () => {
  for (const [type, names] of Object.entries(STARTER_PRODUCTS)) {
    assert.equal(new Set(names).size, names.length, type);
    if (type !== 'OTHER' && type !== 'GAS') assert.ok(names.length > 0, type);
  }
});
