import type { Metadata } from 'next';
import SubscribeForm from '@/components/owner/SubscribeForm';
import { Card, Notice, PageHeader, Pill, SectionTitle } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtDateTime, fmtKes } from '@/lib/format';
import type { SubscriptionOverview } from '@/lib/types';

export const metadata: Metadata = { title: 'Subscription' };

const TONE = { PENDING: 'amber', CONFIRMED: 'green', REJECTED: 'red' } as const;
const LABEL = { PENDING: 'Waiting to be confirmed', CONFIRMED: 'Confirmed', REJECTED: 'Not accepted' } as const;

export default async function SubscriptionPage() {
  const res = await apiSafe<SubscriptionOverview>('/subscription');
  if (res.error !== null) return <Notice tone="error">{res.error}</Notice>;
  const d = res.data;
  const s = d.subscription;
  const date = s.endsAt ? new Date(s.endsAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const text =
    s.state === 'TRIAL' ? `Free trial, ${s.daysLeft} days left (ends ${date})`
    : s.state === 'ACTIVE' ? `Active until ${date} (${s.daysLeft} days left)`
    : s.state === 'GRACE' ? `Ended on ${date}. Renew now to keep selling.`
    : s.state === 'EXPIRED' ? `Ended on ${date}. Selling is switched off until you renew.`
    : 'No limit on this account';
  const pending = d.requests.find((r) => r.status === 'PENDING');

  return (
    <>
      <PageHeader title="Subscription" subtitle="Your plan and renewing" />
      <Card className="p-5">
        <div className="text-xs text-stone-500">Your plan</div>
        <div className="text-lg font-semibold">{text}</div>
      </Card>
      {s.state !== 'UNLIMITED' ? (
        <div className="mt-4">
          {pending ? (
            <Notice tone="info">Payment sent: {fmtKes(pending.amount, 0)}, code {pending.mpesaCode}. We will confirm it soon and extend your plan.</Notice>
          ) : (
            <SubscribeForm data={d} />
          )}
        </div>
      ) : null}
      {d.requests.length > 0 ? (
        <>
          <SectionTitle>Your payments</SectionTitle>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-stone-100">
              {d.requests.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <div className="font-medium">{fmtKes(r.amount, 0)} · {r.period === 'YEARLY' ? 'Yearly' : 'Monthly'}</div>
                    <div className="text-xs text-stone-500">{fmtDateTime(r.createdAt)} · {r.mpesaCode}</div>
                  </div>
                  <Pill tone={TONE[r.status]}>{LABEL[r.status]}</Pill>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </>
  );
}
