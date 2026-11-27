// End-to-end check against a running API:  npm run smoke
// Needs the API up (npm run start:dev) and the database seeded (npm run db:seed).
// It creates its own throw-away business, so it is safe to run repeatedly.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const API = process.env.API_URL ?? 'http://localhost:3000';
const ADMIN_PHONE = process.env.SEED_SUPER_ADMIN_PHONE ?? '0700000000';
const ADMIN_PASSWORD = process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'admin1234';

async function call(method, path, { token, body, expect = 200 } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  assert.equal(res.status, expect, `${method} ${path} -> ${res.status} (wanted ${expect}): ${text}`);
  return json;
}

const step = (name) => console.log(`- ${name}`);
const rand = () => String(Math.floor(100000 + Math.random() * 900000));
const ownerPhone = `0733${rand()}`;
const cashierPhone = `0744${rand()}`;

step('health');
await call('GET', '/health');

step('super admin registers a business with its owner');
const admin = await call('POST', '/auth/login', { body: { phone: ADMIN_PHONE, password: ADMIN_PASSWORD } });
const business = await call('POST', '/businesses', {
  token: admin.accessToken,
  expect: 201,
  body: { name: `Smoke Test ${rand()}`, owner: { name: 'Smoke Owner', phone: ownerPhone, password: 'owner1234' } },
});

step('owner logs in, adds a product, opening stock of 50 kg, and an employee');
const owner = await call('POST', '/auth/login', { body: { phone: ownerPhone, password: 'owner1234' } });
const beef = await call('POST', '/products', { token: owner.accessToken, expect: 201, body: { name: 'Beef', pricePerKg: 700 } });
await call('POST', '/stock/movements', { token: owner.accessToken, expect: 201, body: { productId: beef.id, type: 'OPENING', kg: 50 } });
await call('POST', '/users', { token: owner.accessToken, expect: 201, body: { name: 'Smoke Cashier', phone: cashierPhone, password: 'cashier1234' } });

step('cashier logs in, registers the phone and pulls products');
const cashier = await call('POST', '/auth/login', { body: { phone: cashierPhone, password: 'cashier1234' } });
const deviceId = randomUUID();
const device = await call('POST', '/devices/register', { token: cashier.accessToken, expect: 201, body: { deviceId, name: 'Smoke phone' } });
assert.equal(device.code, 'D1');
const pulled = await call('GET', '/sync/pull', { token: cashier.accessToken });
assert.equal(pulled.products.length, 1);
assert.equal(pulled.stock[0].remainingKg, 50);

step('cashier sells 1.25 kg offline and uploads it (twice, to prove it is not double counted)');
const saleId = randomUUID();
const sale = {
  id: saleId,
  receiptNo: `${device.code}-000001`,
  paymentMethod: 'CASH',
  createdAt: new Date().toISOString(),
  deviceId,
  items: [{ productId: beef.id, weightKg: 1.25, pricePerKg: 700 }],
};
const first = await call('POST', '/sync/push', { token: cashier.accessToken, body: { deviceId, sales: [sale] } });
assert.deepEqual(first.created, [saleId]);
const second = await call('POST', '/sync/push', { token: cashier.accessToken, body: { deviceId, sales: [sale] } });
assert.deepEqual(second.duplicates, [saleId]);
assert.equal(second.created.length, 0);

step('server calculated the receipt');
const receipt = await call('GET', `/sales/${saleId}`, { token: cashier.accessToken });
assert.equal(receipt.total, 875);
assert.equal(receipt.items[0].productName, 'Beef');

step('a different phone reusing the receipt number is rejected, not merged');
const clash = await call('POST', '/sync/push', {
  token: cashier.accessToken,
  body: { sales: [{ ...sale, id: randomUUID() }] },
});
assert.equal(clash.rejected.length, 1);

step('stock dropped by exactly 1.25 kg');
const stock = await call('GET', '/stock', { token: cashier.accessToken });
assert.equal(stock[0].remainingKg, 48.75);

step("owner's dashboard shows it");
const dash = await call('GET', '/dashboard/summary', { token: owner.accessToken });
assert.equal(dash.totals.revenue, 875);
assert.equal(dash.totals.salesCount, 1);
const row = dash.products[0];
assert.equal(row.addedKg, 50);
assert.equal(row.soldKg, 1.25);
assert.equal(row.closingKg, 48.75);

step('stock take finds 3.75 kg missing and raises an alert');
const count = await call('POST', '/stock/count', { token: owner.accessToken, expect: 201, body: { productId: beef.id, countedKg: 45 } });
assert.equal(count.varianceKg, -3.75);
const dash2 = await call('GET', '/dashboard/summary', { token: owner.accessToken });
assert.equal(dash2.totals.unaccountedKg, 3.75);
assert.ok(dash2.alerts.some((a) => a.type === 'STOCK_LOSS'));

step('permissions: cashier cannot edit products or see the dashboard');
await call('POST', '/products', { token: cashier.accessToken, expect: 403, body: { name: 'Goat', pricePerKg: 800 } });
await call('GET', '/dashboard/summary', { token: cashier.accessToken, expect: 403 });
await call('GET', '/businesses', { token: owner.accessToken, expect: 403 });

step('suspending the business locks everyone out immediately');
await call('PATCH', `/businesses/${business.id}`, { token: admin.accessToken, body: { status: 'SUSPENDED' } });
await call('GET', '/stock', { token: cashier.accessToken, expect: 403 });

console.log('\nAll smoke checks passed.');
