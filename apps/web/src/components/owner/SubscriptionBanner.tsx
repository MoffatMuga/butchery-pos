import Link from 'next/link';
import type { Subscription } from '@/lib/types';

const SUPPORT_PHONE = process.env.SUPPORT_PHONE ?? '';

export default function SubscriptionBanner({ sub }: { sub: Subscription | null }) {
  if (!sub || sub.state === 'UNLIMITED') return null;
  if (sub.state === 'ACTIVE' && (sub.daysLeft ?? 99) > 5) return null;

  const contact = SUPPORT_PHONE ? ` Help: ${SUPPORT_PHONE}.` : '';
  let tone = 'border-amber-200 bg-amber-50 text-amber-900';
  let text: string;

  if (sub.state === 'TRIAL') {
    const d = sub.daysLeft ?? 0;
    if (d > 5) tone = 'border-sky-200 bg-sky-50 text-sky-900';
    text = `You are on the free trial: ${d} ${d === 1 ? 'day' : 'days'} left.`;
  } else if (sub.state === 'ACTIVE') {
    const d = sub.daysLeft ?? 0;
    text = `Your plan ends in ${d} ${d === 1 ? 'day' : 'days'}.`;
  } else if (sub.state === 'GRACE') {
    text = `Your subscription has ended. Everything still works for a few more days, then your account becomes read-only.${contact}`;
  } else {
    tone = 'border-red-200 bg-red-50 text-red-900';
    text = `Your subscription has ended, so your account is read-only: you can look at your records but cannot record new sales.${contact} Your data is safe.`;
  }

  return (
    <div role="status" className={`border-b px-4 py-2.5 text-center text-sm ${tone}`}>
      {text}
      {' '}
      <Link href="/subscription" className="font-semibold underline">
        {sub.state === 'TRIAL' ? 'Subscribe' : 'Renew'}
      </Link>
      {'.'}
      {sub.state === 'TRIAL' ? '' : contact}
    </div>
  );
}
