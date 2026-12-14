/**
 * Pure helpers for the sales-per-day statistics (no database, easy to test).
 * All "days" are calendar days in the shop's local time, using a fixed UTC offset
 * in minutes (Kenya = 180).
 */

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export interface DayRow {
  date: string; // YYYY-MM-DD, shop-local
  revenue: number;
  salesCount: number;
  soldKg: number;
  expenses: number; // everything spent that day, including stock bought
  profit: number; // revenue - expenses
}

export function localDateLabel(instant: Date, offsetMinutes: number): string {
  return new Date(instant.getTime() + offsetMinutes * MINUTE_MS).toISOString().slice(0, 10);
}

/**
 * The last `days` local calendar days, ending with (and including) today.
 * Returns the UTC instants that bound that window, plus the first and last local date.
 */
export function periodRange(days: number, offsetMinutes: number, now: Date = new Date()) {
  const localNow = new Date(now.getTime() + offsetMinutes * MINUTE_MS);
  const todayStartUtc = new Date(
    Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()) - offsetMinutes * MINUTE_MS,
  );
  const end = new Date(todayStartUtc.getTime() + DAY_MS);
  const start = new Date(end.getTime() - days * DAY_MS);
  return {
    start,
    end,
    fromDate: localDateLabel(start, offsetMinutes),
    toDate: localDateLabel(new Date(end.getTime() - 1), offsetMinutes),
  };
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Gives one row for every day in the period, including days with no sales (as zeros),
 * so a graph never skips a day. Rows outside the period are ignored.
 */
export function fillDays(fromDate: string, days: number, rows: Partial<DayRow>[]): DayRow[] {
  const byDate = new Map<string, Partial<DayRow>>();
  for (const r of rows) if (r.date) byDate.set(r.date, r);
  const out: DayRow[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(fromDate, i);
    const r = byDate.get(date);
    out.push({
      date,
      revenue: round2(r?.revenue ?? 0),
      salesCount: r?.salesCount ?? 0,
      soldKg: round3(r?.soldKg ?? 0),
      expenses: round2(r?.expenses ?? 0),
      profit: round2(round2(r?.revenue ?? 0) - round2(r?.expenses ?? 0)),
    });
  }
  return out;
}

export function totalsOf(daily: DayRow[]) {
  const revenue = round2(daily.reduce((s, d) => s + d.revenue, 0));
  const salesCount = daily.reduce((s, d) => s + d.salesCount, 0);
  const soldKg = round3(daily.reduce((s, d) => s + d.soldKg, 0));
  const expenses = round2(daily.reduce((s, d) => s + d.expenses, 0));
  return {
    revenue,
    salesCount,
    soldKg,
    expenses,
    profit: round2(revenue - expenses),
    averageSale: salesCount > 0 ? round2(revenue / salesCount) : 0,
    bestDay: daily.reduce<DayRow | null>((best, d) => (d.revenue > (best?.revenue ?? 0) ? d : best), null),
  };
}
