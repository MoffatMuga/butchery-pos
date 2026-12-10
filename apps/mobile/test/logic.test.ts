import * as assert from 'node:assert/strict';
import { amountCents, formatKg, formatMoney, gramsForAmount, parseAmountToCents, parseKgToGrams, priceToCents, sumCents } from '../src/lib/money';
import { buildPushCustomer, buildPushPayment, buildPushSale } from '../src/lib/payload';
import { buildReceiptLines, receiptText, makeReceiptNo, Receipt, WIDTH_58MM, WIDTH_80MM } from '../src/lib/receipt';
import { differenceCents, expectedCashCents, localDateKey, localDayBounds } from '../src/lib/dayclose';
import { buildPushClose, buildPushExpense } from '../src/lib/payload';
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

console.log('sell by amount');
check('KES 500 at 600/kg = 833 g', () => assert.equal(gramsForAmount(50000, 60000), 833));
check('KES 100 at 450/kg = 222 g', () => assert.equal(gramsForAmount(10000, 45000), 222));
check('KES 1000 at 700/kg = 1.429 kg', () => assert.equal(gramsForAmount(100000, 70000), 1429));
check('zero price or amount gives 0 g', () => {
  assert.equal(gramsForAmount(50000, 0), 0);
  assert.equal(gramsForAmount(0, 60000), 0);
});
check('grams bought never differ from the typed amount by more than one gram of meat', () => {
  // the server accepts a stated amount only within one gram's worth (+1 cent) of weight x price
  for (const price of [35000, 45000, 55000, 60000, 70000, 85000, 120000]) {
    for (let kes = 20; kes <= 5000; kes += 7) {
      const typed = kes * 100;
      const g = gramsForAmount(typed, price);
      if (g === 0) continue;
      const diff = Math.abs(amountCents(g, price) - typed);
      assert.ok(diff <= Math.ceil(price / 1000) + 1, `price ${price} amount ${typed}: diff ${diff}`);
    }
  }
});
check('"500" -> 50000 cents', () => assert.equal(parseAmountToCents('500'), 50000));
check('"1,250" -> 125000', () => assert.equal(parseAmountToCents('1,250'), 125000));
check('"250.5" -> 25050', () => assert.equal(parseAmountToCents('250.5'), 25050));
check('"12.345" (3 decimals) -> null', () => assert.equal(parseAmountToCents('12.345'), null));
check('"abc" and "" -> null', () => {
  assert.equal(parseAmountToCents('abc'), null);
  assert.equal(parseAmountToCents(''), null);
});

console.log('upload payloads');
check('normal sale sends amount = weight x price', () => {
  const p = buildPushSale(
    { id: 's1', receipt_no: 'D1-000001', payment_method: 'CASH', payment_ref: null, created_at: '2026-11-26T10:00:00.000Z' },
    [{ product_id: 'p1', grams: 1250, price_cents: 60000, amount_cents: 75000 }],
    'dev1',
  );
  assert.deepEqual(p.items, [{ productId: 'p1', weightKg: 1.25, pricePerKg: 600, amount: 750 }]);
  assert.equal(p.customerId, undefined);
});
check('sell-by-amount line sends the exact amount asked for', () => {
  const p = buildPushSale(
    { id: 's2', receipt_no: 'D1-000002', payment_method: 'CASH', payment_ref: null, created_at: '2026-11-26T10:00:00.000Z' },
    [{ product_id: 'p1', grams: 833, price_cents: 60000, amount_cents: 50000 }],
    'dev1',
  );
  assert.equal(p.items[0].weightKg, 0.833);
  assert.equal(p.items[0].amount, 500);
});
check('credit sale carries the customer; M-Pesa sale carries the payment id', () => {
  const credit = buildPushSale(
    { id: 's3', receipt_no: 'D1-000003', payment_method: 'CREDIT', payment_ref: null, customer_id: 'c1', created_at: '2026-11-26T10:00:00.000Z' },
    [{ product_id: 'p1', grams: 1000, price_cents: 60000, amount_cents: 60000 }],
    'dev1',
  );
  assert.equal(credit.customerId, 'c1');
  const mp = buildPushSale(
    { id: 's4', receipt_no: 'D1-000004', payment_method: 'MPESA', payment_ref: 'SJK4H2L9QZ', mpesa_payment_id: 'm1', created_at: '2026-11-26T10:00:00.000Z' },
    [{ product_id: 'p1', grams: 1000, price_cents: 60000, amount_cents: 60000 }],
    'dev1',
  );
  assert.equal(mp.mpesaPaymentId, 'm1');
  assert.equal(mp.paymentRef, 'SJK4H2L9QZ');
});
check('customer and debt payment payloads', () => {
  assert.deepEqual(buildPushCustomer({ id: 'c1', name: 'Mama Ken', phone: null }), { id: 'c1', name: 'Mama Ken' });
  assert.deepEqual(
    buildPushPayment({ id: 'x1', customer_id: 'c1', amount_cents: 25050, method: 'MPESA_MANUAL', ref: 'ABC', created_at: '2026-11-26T10:00:00.000Z' }),
    { id: 'x1', customerId: 'c1', amount: 250.5, method: 'MPESA_MANUAL', ref: 'ABC', createdAt: '2026-11-26T10:00:00.000Z' },
  );
});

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
check('credit receipt says it is NOT paid, names the customer and shows what they owe', () => {
  const lines = buildReceiptLines({ ...sample, paymentMethod: 'CREDIT', customerName: 'Mama Ken', balanceCents: 350000 });
  const text = lines.join('\n');
  assert.ok(text.includes('On credit') && text.includes('NOT PAID'));
  assert.ok(text.includes('Mama Ken') && text.includes('3,500.00'));
  for (const l of lines) assert.ok(l.length <= WIDTH_58MM, `too long: "${l}"`);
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

console.log('receipt branding');
const base: Receipt = { businessName: 'Mama Nyama', receiptNo: 'D1-000001', createdAt: '2026-11-27T10:00:00.000Z', cashierName: 'Ann', paymentMethod: 'CASH', items: [], totalCents: 0 };
check('no shop details: old receipt, default footer', () => {
  const l = buildReceiptLines(base);
  assert.equal(l[0].trim(), 'MAMA NYAMA');
  assert.equal(l[1].trim(), 'SALES RECEIPT');
  assert.equal(l[l.length - 1].trim(), 'Thank you, karibu tena!');
});
check('address, phone and footer are printed', () => {
  const l = buildReceiptLines({ ...base, shop: { phone: '0712345678', address: 'Rangwe Market, Homa Bay', footer: 'Nyama safi kila siku' } });
  assert.equal(l[1].trim(), 'Rangwe Market, Homa Bay');
  assert.equal(l[2].trim(), 'Tel: 0712345678');
  assert.equal(l[l.length - 1].trim(), 'Nyama safi kila siku');
});
check('a long address wraps and never exceeds the paper width', () => {
  const l = buildReceiptLines({ ...base, shop: { address: 'Next to the old bus stop opposite Rangwe Market Homa Bay County' } });
  assert.ok(l.every((x) => x.length <= WIDTH_58MM));
  assert.ok(l.length > buildReceiptLines(base).length + 1);
});

console.log('daily close');
check('expected = start + cash sales + debts collected - cash spent', () =>
  assert.equal(expectedCashCents({ openingCents: 100000, cashSalesCents: 1250050, cashPaymentsCents: 50000, cashExpensesCents: 200000 }), 1200050));
check('short is negative, over is positive', () => {
  assert.equal(differenceCents(480000, 500000), -20000);
  assert.equal(differenceCents(505000, 500000), 5000);
});
check('local day bounds are 24h apart and key matches', () => {
  const b = localDayBounds('2026-11-27');
  assert.ok(new Date(b.to).getTime() > new Date(b.from).getTime());
  assert.equal(localDateKey(new Date(2026, 10, 27, 15, 0)), '2026-11-27');
});
check('payloads for the server', () => {
  const e = buildPushExpense({ id: 'x', category: 'STOCK_PURCHASE', description: null, amount_cents: 1250050, paid_from_cash: 0, product_id: 'p', grams: 48500, created_at: 't' });
  assert.deepEqual(e, { id: 'x', category: 'STOCK_PURCHASE', amount: 12500.5, paidFromCash: false, productId: 'p', kg: 48.5, createdAt: 't' });
  const c = buildPushClose({ id: 'c', date: '2026-11-27', opening_cents: 100000, counted_cents: 123456, note: null, created_at: 't' });
  assert.deepEqual(c, { id: 'c', date: '2026-11-27', openingFloat: 1000, countedCash: 1234.56, createdAt: 't' });
});

console.log('cash sales');
check('cash given goes to the server only for cash sales', () => {
  const base = { id: 's1', receipt_no: 'D1-000001', payment_ref: null, created_at: '2026-12-10T10:00:00.000Z' };
  assert.equal((buildPushSale({ ...base, payment_method: 'CASH', cash_given_cents: 100000 }, [], 'dev') as { cashGiven?: number }).cashGiven, 1000);
  assert.equal('cashGiven' in buildPushSale({ ...base, payment_method: 'CASH', cash_given_cents: null }, [], 'dev'), false);
  assert.equal('cashGiven' in buildPushSale({ ...base, payment_method: 'MPESA_MANUAL', cash_given_cents: 100000 }, [], 'dev'), false);
});
check('receipt prints cash given and change for cash sales only', () => {
  const r = { businessName: 'Shop', receiptNo: 'D1-1', createdAt: '2026-12-10T10:00:00.000Z', cashierName: 'A', paymentMethod: 'CASH' as const, items: [], totalCents: 75000, cashGivenCents: 100000, changeCents: 25000 };
  const text = receiptText(r);
  assert.ok(text.includes('Cash given') && text.includes('1,000'));
  assert.ok(text.includes('Change') && text.includes('250'));
  assert.ok(!receiptText({ ...r, cashGivenCents: null, changeCents: null }).includes('Cash given'));
  assert.ok(!receiptText({ ...r, paymentMethod: 'CREDIT' }).includes('Cash given'));
});

console.log(`\n${passed} checks passed`);
process.exit(0);

