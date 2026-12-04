/**
 * Subscription prices, in one place (KES).
 *
 *  - 1 branch 499 a month, 2 branches 799, 3 branches 999, then 250 more for each extra branch.
 *  - A year costs 10 months, so two months are free.
 */
export const MONTH_DAYS = 30;
export const YEAR_DAYS = 365;
export const YEAR_MONTHS_CHARGED = 10;

const PRICE_1 = 499;
const PRICE_2 = 799;
const PRICE_3 = 999;
const EXTRA_BRANCH = 250;

export type Period = 'MONTHLY' | 'YEARLY';

export function monthlyPrice(branches: number): number {
  const n = Math.max(1, Math.floor(branches));
  if (n === 1) return PRICE_1;
  if (n === 2) return PRICE_2;
  return PRICE_3 + (n - 3) * EXTRA_BRANCH;
}

export function quote(branches: number, period: Period): { amount: number; days: number; branches: number } {
  const n = Math.max(1, Math.floor(branches));
  const m = monthlyPrice(n);
  return period === 'YEARLY' ? { amount: m * YEAR_MONTHS_CHARGED, days: YEAR_DAYS, branches: n } : { amount: m, days: MONTH_DAYS, branches: n };
}
