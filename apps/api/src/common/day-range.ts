const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * Start and end (as UTC instants) of one calendar day in the shop's local time.
 * `offsetMinutes` is the shop's UTC offset, e.g. 180 for Kenya (UTC+3).
 * With no `date`, it returns "today" as it is right now in the shop.
 */
export function dayRange(date: string | undefined, offsetMinutes: number, now: Date = new Date()) {
  let y: number;
  let m: number;
  let d: number;

  if (date) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) throw new Error('date must look like YYYY-MM-DD');
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    const local = new Date(now.getTime() + offsetMinutes * MINUTE_MS);
    [y, m, d] = [local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate()];
  }

  const start = new Date(Date.UTC(y, m - 1, d) - offsetMinutes * MINUTE_MS);
  const end = new Date(start.getTime() + DAY_MS);
  const label = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { start, end, date: label };
}
