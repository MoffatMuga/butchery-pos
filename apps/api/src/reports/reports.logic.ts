/** Pure helpers for the statement, kept apart from the database so they can be tested. */

export interface StatementSale {
  at: string; // local date and time, "2026-11-24 14:05"
  date: string; // local date, "2026-11-24"
  receiptNo: string;
  cashier: string;
  items: string; // "Beef 1.250 kg, Goat 0.500 kg"
  method: 'CASH' | 'MPESA' | 'CREDIT';
  customer: string | null;
  total: number;
}

const MINUTE_MS = 60_000;

/** A stored instant as the shop's local date and time */
export function localParts(d: Date, offsetMinutes: number): { date: string; time: string } {
  const l = new Date(d.getTime() + offsetMinutes * MINUTE_MS);
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${l.getUTCFullYear()}-${p(l.getUTCMonth() + 1)}-${p(l.getUTCDate())}`,
    time: `${p(l.getUTCHours())}:${p(l.getUTCMinutes())}`,
  };
}

/** Manual M-Pesa codes and STK payments are both "M-Pesa" on a statement */
export function methodGroup(method: string): 'CASH' | 'MPESA' | 'CREDIT' {
  if (method === 'CASH') return 'CASH';
  if (method === 'CREDIT') return 'CREDIT';
  return 'MPESA';
}

/** Number of days from `from` to `to`, counting both ends. Both are YYYY-MM-DD. */
export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

export const money = (n: number): string =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const qtyText = (n: number, byCount: boolean): string => (byCount ? String(Math.round(n)) : n.toFixed(3));

export interface Totals {
  count: number;
  total: number;
  cash: number;
  mpesa: number;
  credit: number;
}

export function totalsOf(sales: Pick<StatementSale, 'method' | 'total'>[]): Totals {
  const t: Totals = { count: sales.length, total: 0, cash: 0, mpesa: 0, credit: 0 };
  for (const s of sales) {
    t.total += s.total;
    if (s.method === 'CASH') t.cash += s.total;
    else if (s.method === 'MPESA') t.mpesa += s.total;
    else t.credit += s.total;
  }
  return t;
}
