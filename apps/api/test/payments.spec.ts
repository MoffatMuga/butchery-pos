/**
 * Checks for sell-by-amount pricing and the M-Pesa helpers (no database or Safaricom needed):
 *   npx ts-node test/payments.spec.ts
 */
import * as assert from 'node:assert/strict';
import { priceLine } from '../src/sales/sale-calc';
import {
  decryptSecret,
  encryptSecret,
  friendlyResult,
  normalizeMsisdn,
  parseCallback,
  stkAmount,
  stkPassword,
  stkTimestamp,
} from '../src/mpesa/mpesa.logic';

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
};

console.log('sell by amount');
check('KES 500 of beef at 600/kg: 0.833 kg, the stated 500.00 is accepted', () => {
  const l = priceLine({ productId: 'p', weightKg: 0.833, pricePerKg: 600, amount: 500 });
  assert.equal(l.amount.toFixed(2), '500.00'); // 0.833 x 600 = 499.80, off by 0.20 which is under one gram (0.61)
});
check('no stated amount: plain weight x price', () => {
  assert.equal(priceLine({ productId: 'p', weightKg: 0.833, pricePerKg: 600 }).amount.toFixed(2), '499.80');
});
check('an invented amount is ignored', () => {
  assert.equal(priceLine({ productId: 'p', weightKg: 0.833, pricePerKg: 600, amount: 450 }).amount.toFixed(2), '499.80');
});
check('amount just inside one gram of tolerance is accepted', () => {
  assert.equal(priceLine({ productId: 'p', weightKg: 1, pricePerKg: 600, amount: 600.6 }).amount.toFixed(2), '600.60');
});
check('amount just outside is ignored', () => {
  assert.equal(priceLine({ productId: 'p', weightKg: 1, pricePerKg: 600, amount: 600.7 }).amount.toFixed(2), '600.00');
});

console.log('m-pesa numbers and amounts');
check('0712345678', () => assert.equal(normalizeMsisdn('0712345678'), '254712345678'));
check('+254 712 345 678', () => assert.equal(normalizeMsisdn('+254 712 345 678'), '254712345678'));
check('254112345678 (01xx numbers)', () => assert.equal(normalizeMsisdn('254112345678'), '254112345678'));
check('712345678 (no zero)', () => assert.equal(normalizeMsisdn('712345678'), '254712345678'));
check('too short -> null', () => assert.equal(normalizeMsisdn('07123'), null));
check('landline -> null', () => assert.equal(normalizeMsisdn('0201234567'), null));
check('amount rounds to nearest shilling, minimum 1', () => {
  assert.equal(stkAmount(499.8), 500);
  assert.equal(stkAmount(0.2), 1);
  assert.equal(stkAmount(1250.4), 1250);
});
check('timestamp is Nairobi time, 14 digits', () => {
  assert.equal(stkTimestamp(new Date('2026-11-25T21:30:05Z')), '20261126003005');
});
check('password is base64(shortcode+passkey+timestamp)', () => {
  assert.equal(stkPassword('174379', 'abc', '20261126003005'), Buffer.from('174379abc20261126003005').toString('base64'));
});

console.log('m-pesa callback');
const okBody = {
  Body: {
    stkCallback: {
      MerchantRequestID: 'm-1',
      CheckoutRequestID: 'ws_CO_123',
      ResultCode: 0,
      ResultDesc: 'The service request is processed successfully.',
      CallbackMetadata: {
        Item: [
          { Name: 'Amount', Value: 500 },
          { Name: 'MpesaReceiptNumber', Value: 'SJK4H2L9QZ' },
          { Name: 'TransactionDate', Value: 20261126003005 },
          { Name: 'PhoneNumber', Value: 254712345678 },
        ],
      },
    },
  },
};
check('success callback is read', () => {
  const c = parseCallback(okBody)!;
  assert.equal(c.checkoutRequestId, 'ws_CO_123');
  assert.equal(c.resultCode, 0);
  assert.equal(c.receipt, 'SJK4H2L9QZ');
  assert.equal(c.amount, 500);
  assert.equal(c.phone, '254712345678');
});
check('failure callback has no metadata', () => {
  const c = parseCallback({ Body: { stkCallback: { CheckoutRequestID: 'x', ResultCode: 1032, ResultDesc: 'Request cancelled by user' } } })!;
  assert.equal(c.resultCode, 1032);
  assert.equal(c.receipt, undefined);
  assert.equal(friendlyResult(c.resultCode, c.resultDesc), 'The customer cancelled the request.');
});
check('garbage is rejected, not crashed on', () => {
  assert.equal(parseCallback(null), null);
  assert.equal(parseCallback({}), null);
  assert.equal(parseCallback({ Body: {} }), null);
  assert.equal(parseCallback('hello'), null);
});

console.log('secret encryption');
check('round trip', () => {
  const enc = encryptSecret('my-passkey-123', 'server-secret');
  assert.notEqual(enc, 'my-passkey-123');
  assert.equal(decryptSecret(enc, 'server-secret'), 'my-passkey-123');
});
check('same text encrypts differently each time', () => {
  assert.notEqual(encryptSecret('a', 'k'), encryptSecret('a', 'k'));
});
check('wrong key fails', () => {
  assert.throws(() => decryptSecret(encryptSecret('a', 'k1'), 'k2'));
});
check('tampering fails', () => {
  const parts = encryptSecret('hello', 'k').split(':');
  parts[3] = Buffer.from('tampered!').toString('base64');
  assert.throws(() => decryptSecret(parts.join(':'), 'k'));
});

console.log(`\n${passed} checks passed`);
