/**
 * Pure helpers for the daily cash count (no React Native imports, so they run in tests).
 * The same arithmetic as the server: expected = start + cash sales + cash debts collected - cash spent.
 * difference = counted - expected (negative = money missing).
 */

export function expectedCashCents(i: { openingCents: number; cashSalesCents: number; cashPaymentsCents: number; cashExpensesCents: number }): number {
  return i.openingCents + i.cashSalesCents + i.cashPaymentsCents - i.cashExpensesCents;
}

export function differenceCents(countedCents: number, expectedCents: number): number {
  return countedCents - expectedCents;
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** The phone's local calendar day as YYYY-MM-DD */
export function localDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

/** ISO instants bounding a local calendar day on this phone */
export function localDayBounds(date: string): { from: string; to: string } {
  const [y, m, d] = date.split('-').map(Number);
  return { from: new Date(y, m - 1, d).toISOString(), to: new Date(y, m - 1, d + 1).toISOString() };
}

export const EXPENSE_CATEGORIES = [
  ['STOCK_PURCHASE', 'Meat / stock bought'],
  ['TRANSPORT', 'Transport'],
  ['RENT', 'Rent'],
  ['SALARY', 'Salaries'],
  ['ELECTRICITY', 'Electricity and water'],
  ['PACKAGING', 'Packaging'],
  ['LICENSES', 'Licences'],
  ['REPAIRS', 'Repairs'],
  ['OTHER', 'Other'],
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number][0];

export const expenseLabel = (c: string) => EXPENSE_CATEGORIES.find(([k]) => k === c)?.[1] ?? c;
