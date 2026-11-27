/**
 * Plain checks for the pure logic (no database needed): npm test
 */
import * as assert from 'node:assert/strict';
import { normalizePhone } from '../src/common/phone';
import { priceLine, priceSale } from '../src/sales/sale-calc';
import { dayRange } from '../src/common/day-range';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

console.log('phone numbers');
check('0712 345 678 -> 254712345678', () => assert.equal(normalizePhone('0712 345 678'), '254712345678'));
check('+254712345678 -> 254712345678', () => assert.equal(normalizePhone('+254712345678'), '254712345678'));
check('712345678 -> 254712345678', () => assert.equal(normalizePhone('712345678'), '254712345678'));
check('01xx numbers work too', () => assert.equal(normalizePhone('0112345678'), '254112345678'));
check('non-Kenyan numbers are left alone', () => assert.equal(normalizePhone('+1 (415) 555-0100'), '14155550100'));

console.log('pricing');
check('1.250 kg x 700 = 875.00', () => assert.equal(priceLine({ productId: 'p', weightKg: 1.25, pricePerKg: 700 }).amount.toFixed(2), '875.00'));
check('0.333 kg x 550 rounds to cents (183.15)', () => assert.equal(priceLine({ productId: 'p', weightKg: 0.333, pricePerKg: 550 }).amount.toFixed(2), '183.15'));
check('tiny amounts round down to 0.00 (0.001 kg x 0.50)', () => assert.equal(priceLine({ productId: 'p', weightKg: 0.001, pricePerKg: 0.5 }).amount.toFixed(2), '0.00'));
check('no floating point drift (0.1 + 0.2 style)', () => {
  const { total } = priceSale([
    { productId: 'a', weightKg: 0.1, pricePerKg: 100 },
    { productId: 'b', weightKg: 0.2, pricePerKg: 100 },
  ]);
  assert.equal(total.toFixed(2), '30.00');
});
check('weight is trimmed to grams', () => assert.equal(priceLine({ productId: 'p', weightKg: 1.23456, pricePerKg: 100 }).weightKg.toString(), '1.235'));
check('sale total is the sum of rounded lines', () => {
  const { total, lines } = priceSale([
    { productId: 'beef', weightKg: 1.25, pricePerKg: 700 },
    { productId: 'fish', weightKg: 0.8, pricePerKg: 450 },
    { productId: 'chicken', weightKg: 2.1, pricePerKg: 550 },
  ]);
  assert.equal(lines.map((l) => l.amount.toFixed(2)).join(','), '875.00,360.00,1155.00');
  assert.equal(total.toFixed(2), '2390.00');
});

console.log('day boundaries (Kenya, UTC+3)');
check('today starts at 21:00 UTC the day before', () => {
  const now = new Date('2026-11-24T19:00:00Z'); // 22:00 in Nairobi on the 24th
  const r = dayRange(undefined, 180, now);
  assert.equal(r.date, '2026-11-24');
  assert.equal(r.start.toISOString(), '2026-11-23T21:00:00.000Z');
  assert.equal(r.end.toISOString(), '2026-11-24T21:00:00.000Z');
});
check('just after midnight in Nairobi is already the next day', () => {
  const now = new Date('2026-11-24T21:30:00Z'); // 00:30 on the 25th in Nairobi
  assert.equal(dayRange(undefined, 180, now).date, '2026-11-25');
});
check('explicit date', () => {
  const r = dayRange('2026-01-05', 180);
  assert.equal(r.start.toISOString(), '2026-01-04T21:00:00.000Z');
});
check('bad date is rejected', () => assert.throws(() => dayRange('05/01/2026', 180)));

console.log(`\n${passed} checks passed`);
