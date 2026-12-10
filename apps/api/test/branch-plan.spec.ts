import assert from 'node:assert/strict';
import { demoPhones, mayAddBranch } from '../src/common/branch-plan';

const now = new Date('2026-12-10T00:00:00Z');
const day = 86_400_000;
const demo = demoPhones(undefined);
assert.deepEqual(demo, ['254711111111']);

// free trial: no
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now + 5 * day), paidUntil: null }, ['254700000001'], demo, now), false);
// trial ended: no
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now - 30 * day), paidUntil: null }, ['254700000001'], demo, now), false);
// paid: yes
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now - 30 * day), paidUntil: new Date(+now + 20 * day) }, ['254700000001'], demo, now), true);
// paid but lapsed: no
assert.equal(mayAddBranch({ trialEndsAt: null, paidUntil: new Date(+now - 2 * day) }, ['254700000001'], demo, now), false);
// admin-made shop with no dates: yes
assert.equal(mayAddBranch({ trialEndsAt: null, paidUntil: null }, ['254700000001'], demo, now), true);
// the demo shop is always allowed, even on an expired trial
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now - 90 * day), paidUntil: null }, ['254711111111'], demo, now), true);
console.log('branch-plan ok');

// owners who signed up with an email have no phone number: that must not break the check
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now + 3 * day), paidUntil: null }, [null], demo, now), false);
assert.equal(mayAddBranch({ trialEndsAt: new Date(+now - 30 * day), paidUntil: new Date(+now + 20 * day) }, [null], demo, now), true);

// sign-in and reset take an email or a phone number
import { userWhere } from '../src/common/identifier';
assert.deepEqual(userWhere('  Alice@Example.COM '), { email: 'alice@example.com' });
assert.deepEqual(userWhere('0712 345 678'), { phone: '254712345678' });
console.log('identifier ok');
