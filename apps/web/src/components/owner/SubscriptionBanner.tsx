import type { Subscription } from '@/lib/types';

const SUPPORT_PHONE = process.env.SUPPORT_PHONE ?? '';

export default function SubscriptionBanner({ sub }: { sub: Subscription | null }) {
  if (!sub || sub.state === 'UNLIMITED' || sub.state === 'ACTIVE') return null;

  const contact = SUPPORT_PHONE ? ` Call or WhatsApp ${SUPPORT_PHONE} to renew.` : ' Contact support to renew.';
  let tone = 'border-amber-200 bg-amber-50 text-amber-900';
  let text: string;

  if (sub.state === 'TRIAL') {
    const d = sub.daysLeft ?? 0;
    if (d > 5) tone = 'border-sky-200 bg-sky-50 text-sky-900';
    text = `Free trial: ${d} ${d === 1 ? 'day' : 'days'} left.${d <= 5 ? contact : ''}`;
  } else if (sub.state === 'GRACE') {
    text = `Your subscription has ended. Everything still works for a few more days, then your account becomes read-only.${contact}`;
  } else {
    tone = 'border-red-200 bg-red-50 text-red-900';
    text = `Your subscription has ended, so your account is read-only: you can look at your records but cannot record new sales.${contact} Your data is safe.`;
  }

  return (
    <div role="status" className={`border-b px-4 py-2.5 text-center text-sm ${tone}`}>
      {text}
    </div>
  );
}
