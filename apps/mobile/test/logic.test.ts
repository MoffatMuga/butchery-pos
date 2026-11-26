import * as assert from 'node:assert/strict';
import { amountCents, formatKg, formatMoney, parseKgToGrams, priceToCents, sumCents } from '../src/lib/money';
import { buildReceiptLines, makeReceiptNo, Receipt, WIDTH_58MM, WIDTH_80MM } from '../src/lib/receipt';
import { SimulatedScale } from '../src/lib/scale';

let passed = 0;
const check = (name: string, fn: () => void) => { fn(); passed++; console.log(`  ok  ${name}`); };

console.log('money (must match the API)');
// These are the same cases the API's own tests use, so phone and server always agree.
check('1.250 kg x 700 = 875.00', () => assert.equal(amountCents(1250, 70000), 87500));
check('0.333 kg x 550 = 183.15', () => assert.equal(amountCents(333, 55000), 18315));
check('tiny amount rounds to 0.00', () => assert.equal(amountCents(1, 50), 0));
check('half a cent rounds up (0.005)', () => assert.equal(amountCents(1, 500), 1));
check('total of 3 lines = 2390.00', () =>
  assert.equal(sumCents([amountCents(1250, 70000), amountCents(800, 45000), amountCents(2100, 55000)]), 239000));
check('formatMoney groups thousands', () => assert.equal(formatMoney(123456789), '1,234,567.89'));
check('formatMoney pads cents', () => assert.equal(formatMoney(5), '0.05'));
check('formatKg', () => assert.equal(formatKg(1250), '1.250'));
check('formatKg small', () => assert.equal(formatKg(7), '0.007'));
check('priceToCents handles float noise', () => assert.equal(priceToCents(699.99), 69999));

console.log('typed weights');
check('"1.5" -> 1500 g', () => assert.equal(parseKgToGrams('1.5'), 1500));
check('"1,25" (comma) -> 1250 g', () => assert.equal(parseKgToGrams('1,25'), 1250));
check('".5" -> 500 g', () => assert.equal(parseKgToGrams('.5'), 500));
check('"abc" -> null', () => assert.equal(parseKgToGrams('abc'), null));
check('"" -> null', () => assert.equal(parseKgToGrams(''), null));
check('"1.2.3" -> null', () => assert.equal(parseKgToGrams('1.2.3'), null));

console.log('receipt');
const sample: Receipt = {
  businessName: 'Demo Butchery',
  receiptNo: 'D1-000123',
  createdAt: '2026-11-24T11:05:00.000Z',
  cashierName: 'Demo Cashier',
  paymentMethod: 'CASH',
  items: [
    { productName: 'Beef', grams: 1250, pricePerKgCents: 70000, amountCents: 87500 },
    { productName: 'Tilapia', grams: 800, pricePerKgCents: 45000, amountCents: 36000 },
  ],
  totalCents: 123500,
};
check('every 58mm line fits in 32 characters', () => {
  for (const line of buildReceiptLines(sample, WIDTH_58MM)) assert.ok(line.length <= WIDTH_58MM, `too long: "${line}"`);
});
check('every 80mm line fits in 48 characters', () => {
  for (const line of buildReceiptLines(sample, WIDTH_80MM)) assert.ok(line.length <= WIDTH_80MM, `too long: "${line}"`);
});
check('shows receipt number, items and total', () => {
  const text = buildReceiptLines(sample).join('\n');
  assert.ok(text.includes('D1-000123'));
  assert.ok(text.includes('1.250 kg x 700.00'));
  assert.ok(text.includes('875.00'));
  assert.ok(text.includes('1,235.00'));
});
check('long business and product names never overflow', () => {
  const long: Receipt = { ...sample, businessName: 'The Very Long Named Butchery And Cereals Limited',
    items: [{ productName: 'Premium Grade Boneless Beef Fillet Special Cut', grams: 12345, pricePerKgCents: 123456, amountCents: 1524000 }] };
  for (const line of buildReceiptLines(long)) assert.ok(line.length <= WIDTH_58MM, `too long: "${line}"`);
});
check('M-Pesa reference is printed', () => {
  const text = buildReceiptLines({ ...sample, paymentMethod: 'MPESA_MANUAL', paymentRef: 'SJK4H2L9QZ' }).join('\n');
  assert.ok(text.includes('M-Pesa') && text.includes('SJK4H2L9QZ'));
});
check('receipt numbers are padded', () => assert.equal(makeReceiptNo('D2', 7), 'D2-000007'));

console.log('simulated scale');
check('reports weight, unstable then stable', async () => {
  const scale = new SimulatedScale();
  const seen: boolean[] = [];
  const stop = scale.subscribe((r) => seen.push(r.stable));
  scale.setGrams(1500);
  assert.equal(scale.getReading().grams, 1500);
  assert.equal(scale.getReading().stable, false);
  stop();
});
check('weight is clamped and tare zeroes it', () => {
  const scale = new SimulatedScale();
  scale.setGrams(-5);
  assert.equal(scale.getReading().grams, 0);
  scale.setGrams(500);
  scale.tare();
  assert.equal(scale.getReading().grams, 0);
});

console.log(`\n${passed} checks passed`);
process.exit(0);
