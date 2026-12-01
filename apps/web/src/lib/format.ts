/** Everything is shown in Kenyan time, on the server and in the browser alike, so the two always agree. */
export const DISPLAY_TZ = 'Africa/Nairobi';

export function fmtMoney(n: number, decimals = 2): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${n < 0 ? '-' : ''}${grouped}${frac ? '.' + frac : ''}`;
}

export const fmtKes = (n: number, decimals = 2) => `KES ${fmtMoney(n, decimals)}`;

/** 1234567 -> "1.2M", 12500 -> "12.5k". For chart axes where space is tight. */
export function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(n / 1_000)}k`;
  return String(Math.round(n));
}
const trim = (n: number) => String(Math.round(n * 10) / 10);

export function fmtKg(n: number): string {
  return `${(Math.round(n * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '') || '0'} kg`;
}

/** A quantity for gas shops (whole cylinders) or kilograms for everyone else */
export function fmtQty(n: number, byCount: boolean): string {
  return byCount ? String(Math.round(n)) : fmtKg(n);
}

/** Kilograms with a sign, for stock movements: +50 kg / -1.25 kg */
export function fmtSignedKg(n: number): string {
  return `${n > 0 ? '+' : ''}${fmtKg(n)}`;
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: DISPLAY_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function fmtDateTime(iso: string | Date): string {
  return dateTime.format(new Date(iso)).replace(',', '');
}

/** "24 Nov" from "2026-11-24" */
export function fmtDayShort(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** "Tue 24 Nov 2026" from "2026-11-24" */
export function fmtDayLong(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2 h ago", "3 days ago", "never" */
export function fmtAgo(iso: string | null, now: Date = new Date()): string {
  if (!iso) return 'Never';
  const mins = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/** Today's date (YYYY-MM-DD) in the shop's local time */
export function todayLocal(offsetMinutes: number, now: Date = new Date()): string {
  return new Date(now.getTime() + offsetMinutes * 60_000).toISOString().slice(0, 10);
}

/** The UTC instants that start and end a local calendar day, as ISO strings the API accepts */
export function dayBoundsIso(date: string, offsetMinutes: number): { from: string; to: string } {
  const [y, m, d] = date.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d) - offsetMinutes * 60_000;
  return { from: new Date(start).toISOString(), to: new Date(start + 86_400_000 - 1).toISOString() };
}

export const isDateParam = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export const PAYMENT_LABEL: Record<string, string> = { CASH: 'Cash', MPESA_MANUAL: 'M-Pesa', MPESA: 'M-Pesa', CREDIT: 'On credit' };
