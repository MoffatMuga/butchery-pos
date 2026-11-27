import * as assert from 'node:assert/strict';
import { fillDays, localDateLabel, periodRange, totalsOf } from '../src/stats/stats.logic';

let passed = 0;
const check = (name: string, fn: () => void) => { fn(); passed++; console.log(`  ok  ${name}`); };
const KE = 180; // UTC+3

console.log('period (Kenya, UTC+3)');
check('30 days ending today, evening in Nairobi', () => {
  const now = new Date('2026-11-24T19:00:00Z'); // 22:00 on the 24th in Nairobi
  const p = periodRange(30, KE, now);
  assert.equal(p.toDate, '2026-11-24');
  assert.equal(p.fromDate, '2026-10-26');
  assert.equal(p.end.toISOString(), '2026-11-24T21:00:00.000Z');
  assert.equal(p.start.toISOString(), '2026-10-25T21:00:00.000Z');
});
check('just after midnight in Nairobi counts as the new day', () => {
  const p = periodRange(7, KE, new Date('2026-11-24T21:30:00Z'));
  assert.equal(p.toDate, '2026-11-25');
  assert.equal(p.fromDate, '2026-11-19');
});
check('1 day = just today', () => {
  const p = periodRange(1, KE, new Date('2026-11-24T10:00:00Z'));
  assert.equal(p.fromDate, p.toDate);
});
check('month boundary', () => {
  const p = periodRange(3, KE, new Date('2026-03-01T10:00:00Z'));
  assert.equal(p.fromDate, '2026-02-27');
});
check('local date label shifts a late-evening UTC time to the next Nairobi day', () =>
  assert.equal(localDateLabel(new Date('2026-11-24T22:30:00Z'), KE), '2026-11-25'));

console.log('zero-filling');
check('every day is present, missing days are zero', () => {
  const rows = fillDays('2026-11-20', 5, [
    { date: '2026-11-21', revenue: 1500.5, salesCount: 3, soldKg: 2.25 },
    { date: '2026-11-23', revenue: 700, salesCount: 1, soldKg: 1 },
  ]);
  assert.deepEqual(rows.map((r) => r.date), ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24']);
  assert.deepEqual(rows.map((r) => r.revenue), [0, 1500.5, 0, 700, 0]);
  assert.deepEqual(rows.map((r) => r.salesCount), [0, 3, 0, 1, 0]);
});
check('crosses a month and a leap day correctly', () => {
  assert.deepEqual(fillDays('2028-02-27', 4, []).map((r) => r.date), ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01']);
});
check('rows outside the period are ignored', () => {
  const rows = fillDays('2026-11-20', 2, [{ date: '2026-12-31', revenue: 999, salesCount: 9, soldKg: 9 }]);
  assert.equal(rows.reduce((s, r) => s + r.revenue, 0), 0);
});
check('floating point noise is cleaned up', () => {
  const rows = fillDays('2026-11-20', 1, [{ date: '2026-11-20', revenue: 0.1 + 0.2, salesCount: 1, soldKg: 0.1 + 0.2 }]);
  assert.equal(rows[0].revenue, 0.3);
  assert.equal(rows[0].soldKg, 0.3);
});

console.log('totals');
check('sums, average and best day', () => {
  const t = totalsOf(fillDays('2026-11-20', 3, [
    { date: '2026-11-20', revenue: 1000, salesCount: 2, soldKg: 1.5 },
    { date: '2026-11-22', revenue: 3000.5, salesCount: 4, soldKg: 4 },
  ]));
  assert.equal(t.revenue, 4000.5);
  assert.equal(t.salesCount, 6);
  assert.equal(t.soldKg, 5.5);
  assert.equal(t.averageSale, 666.75);
  assert.equal(t.bestDay?.date, '2026-11-22');
});
check('no sales at all: zero average, no best day', () => {
  const t = totalsOf(fillDays('2026-11-20', 3, []));
  assert.equal(t.averageSale, 0);
  assert.equal(t.bestDay, null);
});

console.log(`\n${passed} checks passed`);
