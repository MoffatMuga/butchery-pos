import { subscriptionOf } from './subscription';

/** Owner phone numbers that may always add branches (a demo shop for showing the app). Comma separated, in 2547... form. */
export function demoPhones(env: string | undefined): string[] {
  return (env ?? '254711111111').split(',').map((p) => p.trim()).filter(Boolean);
}

/**
 * Extra branches are part of a paid plan. A shop on its free trial has its first branch only.
 * Shops the platform admin set up with no dates (unlimited) and the demo shop are allowed.
 */
export function mayAddBranch(
  business: { trialEndsAt: Date | null; paidUntil: Date | null },
  ownerPhones: Array<string | null>,
  demo: string[],
  now: Date = new Date(),
): boolean {
  if (ownerPhones.some((p) => !!p && demo.includes(p))) return true;
  const state = subscriptionOf(business, now).state;
  return state === 'ACTIVE' || state === 'UNLIMITED';
}

export const NEED_PAID = 'Extra branches are part of a paid plan. Open Subscription, pay, and then you can add them.';

/** Cashiers follow the same rule as extra branches: they come with a paid plan. On the free trial the owner sells alone. */
export const NEED_PAID_STAFF = 'Adding cashiers is part of a paid plan. On the free trial you sell on your own. Open Subscription, pay, and then you can add them.';
