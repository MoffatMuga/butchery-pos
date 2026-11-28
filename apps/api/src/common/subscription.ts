/**
 * Trial and subscription rules, in one place.
 *
 *  - A shop that signs up itself gets TRIAL_DAYS of free use.
 *  - When the trial (or the paid period) ends there are GRACE_DAYS where everything still works but the app nags,
 *    so a shop that is a day late renewing never loses a sale.
 *  - After that the account is read-only: owners can still look at their data, but nothing new can be recorded
 *    until they renew. Nothing is ever deleted.
 *  - An account with no dates at all was created by the platform admin and is never locked.
 */
export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 7;

export type SubscriptionState = 'UNLIMITED' | 'TRIAL' | 'ACTIVE' | 'GRACE' | 'EXPIRED';

export interface SubscriptionInfo {
  state: SubscriptionState;
  /** when the trial or paid period ends (ISO), null when unlimited */
  endsAt: string | null;
  /** whole days left; 0 once it has ended */
  daysLeft: number | null;
  /** when read-only mode starts (ISO), only while in the grace period */
  lockedAt: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

export function subscriptionOf(b: { trialEndsAt: Date | null; paidUntil: Date | null }, now: Date = new Date()): SubscriptionInfo {
  const dates = [b.trialEndsAt, b.paidUntil].filter((d): d is Date => !!d);
  if (dates.length === 0) return { state: 'UNLIMITED', endsAt: null, daysLeft: null, lockedAt: null };

  const ends = new Date(Math.max(...dates.map((d) => d.getTime())));
  const paid = !!b.paidUntil && b.paidUntil.getTime() >= ends.getTime();

  if (now.getTime() <= ends.getTime()) {
    return {
      state: paid ? 'ACTIVE' : 'TRIAL',
      endsAt: ends.toISOString(),
      daysLeft: Math.ceil((ends.getTime() - now.getTime()) / DAY_MS),
      lockedAt: null,
    };
  }
  const lockAt = addDays(ends, GRACE_DAYS);
  if (now.getTime() <= lockAt.getTime()) {
    return { state: 'GRACE', endsAt: ends.toISOString(), daysLeft: 0, lockedAt: lockAt.toISOString() };
  }
  return { state: 'EXPIRED', endsAt: ends.toISOString(), daysLeft: 0, lockedAt: lockAt.toISOString() };
}

/** Renewing adds time on top of what is left, or starts from today if it already ended. */
export function extendedUntil(b: { trialEndsAt: Date | null; paidUntil: Date | null }, days: number, now: Date = new Date()): Date {
  const latest = [b.trialEndsAt, b.paidUntil, now].filter((d): d is Date => !!d).reduce((a, d) => (d.getTime() > a.getTime() ? d : a));
  return addDays(latest, days);
}
