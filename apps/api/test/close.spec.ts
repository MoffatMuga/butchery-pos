import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeFigures } from '../src/common/close-math';
import { fillDays, totalsOf } from '../src/stats/stats.logic';

test('exact count: nothing missing', () => {
  const r = closeFigures({ openingFloat: 1000, cashSales: 12500.5, cashPayments: 500, cashExpenses: 2000, countedCash: 12000.5 });
  assert.equal(r.expected.toNumber(), 12000.5);
  assert.equal(r.difference.toNumber(), 0);
});

test('short till gives a negative difference, extra gives positive', () => {
  const short = closeFigures({ openingFloat: 0, cashSales: 5000, cashPayments: 0, cashExpenses: 0, countedCash: 4800 });
  assert.equal(short.difference.toNumber(), -200);
  const over = closeFigures({ openingFloat: 0, cashSales: 5000, cashPayments: 0, cashExpenses: 0, countedCash: 5050 });
  assert.equal(over.difference.toNumber(), 50);
});

test('decimals do not drift', () => {
  const r = closeFigures({ openingFloat: 0.1, cashSales: 0.2, cashPayments: 0, cashExpenses: 0, countedCash: 0.3 });
  assert.equal(r.difference.toNumber(), 0);
});

test('expenses and profit per day', () => {
  const rows = fillDays('2026-11-20', 3, [
    { date: '2026-11-20', revenue: 1000, salesCount: 2, soldKg: 3, expenses: 400 },
    { date: '2026-11-21', revenue: 0, salesCount: 0, soldKg: 0, expenses: 250 },
  ]);
  assert.equal(rows[0].profit, 600);
  assert.equal(rows[1].profit, -250);
  assert.equal(rows[2].expenses, 0);
  const t = totalsOf(rows);
  assert.equal(t.expenses, 650);
  assert.equal(t.profit, 350);
});
