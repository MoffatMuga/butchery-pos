import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysBetween, localParts, methodGroup, money, totalsOf } from '../src/reports/reports.logic';

test('local date and time uses the shop offset', () => {
  // 21:30 UTC is already the next day at UTC+3
  assert.deepEqual(localParts(new Date('2026-11-24T21:30:00Z'), 180), { date: '2026-11-25', time: '00:30' });
  assert.deepEqual(localParts(new Date('2026-11-24T10:05:00Z'), 180), { date: '2026-11-24', time: '13:05' });
});

test('days between counts both ends', () => {
  assert.equal(daysBetween('2026-11-01', '2026-11-01'), 1);
  assert.equal(daysBetween('2026-11-01', '2026-11-30'), 30);
  assert.equal(daysBetween('2026-02-27', '2026-03-02'), 4);
  assert.ok(daysBetween('2026-11-30', '2026-11-01') < 1);
});

test('both kinds of M-Pesa count as M-Pesa, and the totals add up', () => {
  assert.equal(methodGroup('MPESA_MANUAL'), 'MPESA');
  assert.equal(methodGroup('MPESA'), 'MPESA');
  assert.equal(methodGroup('CASH'), 'CASH');
  assert.equal(methodGroup('CREDIT'), 'CREDIT');
  const t = totalsOf([
    { method: 'CASH', total: 100 },
    { method: 'MPESA', total: 250.5 },
    { method: 'CREDIT', total: 40 },
  ]);
  assert.deepEqual(t, { count: 3, total: 390.5, cash: 100, mpesa: 250.5, credit: 40 });
  assert.equal(money(1234.5), '1,234.50');
});
