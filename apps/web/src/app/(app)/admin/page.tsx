import type { Metadata } from 'next';
import Link from 'next/link';
import { Banknote, Building2, Receipt, UserCheck } from 'lucide-react';
import RevenueBars from '@/components/admin/RevenueBars';
import SubscriptionGauge from '@/components/admin/SubscriptionGauge';
import SalesChart from '@/components/SalesChart';
import { Card, EmptyState, KpiCard, Notice, PageHeader, SectionTitle, ShareBar, StatusPill, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtAgo, fmtKes } from '@/lib/format';
import type { DailyStats, Overview, SubscriptionStats } from '@/lib/types';

export const metadata: Metadata = { title: 'Overview' };

export default async function AdminOverview() {
  const [ov, stats, subs] = await Promise.all([
    apiSafe<Overview>('/admin/overview'),
    apiSafe<DailyStats>('/admin/stats/daily?days=30'),
    apiSafe<SubscriptionStats>('/admin/subscriptions'),
  ]);
  if (ov.error !== null) return <Notice tone="error">{ov.error}</Notice>;

  const o = ov.data;
  const maxRevenue = Math.max(0, ...o.rows.map((r) => r.last30Revenue));

  return (
    <>
      <PageHeader title="Overview" subtitle="All businesses on the platform" />

      {subs.error === null ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard tone="brand" icon={Banknote} label="Subscriptions this month" value={fmtKes(subs.data.revenue.thisMonth, 0)} hint={`${fmtKes(subs.data.revenue.total, 0)} received in total`} />
            <KpiCard icon={UserCheck} label="Active subscribers" value={`${subs.data.shops.active} of ${subs.data.shops.total}`} hint={`${subs.data.shops.paying} paying · ${subs.data.shops.freePlan} on a free plan`} />
            <KpiCard icon={Building2} label="On trial" value={subs.data.shops.trial} hint={`${subs.data.shops.grace} in grace week · ${subs.data.shops.expired} expired`} />
            <KpiCard icon={Receipt} label="Shop sales today" value={fmtKes(o.today.revenue, 0)} hint={`${o.today.salesCount} sales · ${fmtKes(o.last30.revenue, 0)} in 30 days`} />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-base font-semibold">Active subscribers</h2>
              <p className="mb-2 text-xs text-stone-500">Share of all shops that are active, on trial or not active</p>
              <SubscriptionGauge data={subs.data.shops} />
            </Card>
            <Card className="p-5 lg:col-span-3">
              <h2 className="text-base font-semibold">Subscription revenue</h2>
              <p className="mb-3 text-xs text-stone-500">Money received per month, last 6 months</p>
              <RevenueBars months={subs.data.revenue.months} />
            </Card>
          </div>

          <SectionTitle>Recent payments</SectionTitle>
          <Card className="overflow-hidden">
            {subs.data.recent.length === 0 ? (
              <EmptyState title="No payments recorded yet" hint="Open a business and use Record payment when a shop pays you." />
            ) : (
              <ul className="divide-y divide-stone-100">
                {subs.data.recent.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <Link href={`/admin/businesses/${p.businessId}`} className="font-medium hover:text-brand-700 hover:underline">
                        {p.businessName}
                      </Link>
                      <div className="text-xs text-stone-500">
                        +{p.days} days{p.method ? ` · ${p.method}` : ''}{p.reference ? ` · ${p.reference}` : ''} · {fmtAgo(p.createdAt)}
                      </div>
                    </div>
                    <div className="shrink-0 font-semibold">{p.amount > 0 ? fmtKes(p.amount, 0) : 'Free'}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard label="Businesses" value={o.businesses.total} hint={`${o.businesses.active} active`} />
          <KpiCard tone="brand" label="Sales today" value={fmtKes(o.today.revenue, 0)} hint={`${o.today.salesCount} sales`} />
        </div>
      )}

      <Card className="mt-6 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">All businesses: sales per day</h2>
          <Link href="/admin/statistics" className="text-xs font-medium text-brand-700 hover:underline">
            Full statistics →
          </Link>
        </div>
        {stats.error !== null ? <Notice tone="error">{stats.error}</Notice> : <SalesChart data={stats.data.daily} height={260} />}
      </Card>

      <SectionTitle
        right={
          <Link href="/admin/businesses" className="text-xs font-medium text-brand-700 hover:underline">
            Manage businesses →
          </Link>
        }
      >
        Businesses
      </SectionTitle>
      <Card className="overflow-hidden">
        {o.rows.length === 0 ? (
          <EmptyState title="No businesses yet" hint="Register the first one from the Businesses page." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className={thCls}>Business</th>
                  <th className={thCls}>Status</th>
                  <th className={`${thCls} text-right`}>Today</th>
                  <th className={`${thCls} text-right`}>Last 30 days</th>
                  <th className={thCls}>Share</th>
                  <th className={thCls}>Last sale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {o.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <td className={tdCls}>
                      <Link href={`/admin/businesses/${r.id}`} className="font-medium hover:text-brand-700 hover:underline">
                        {r.name}
                      </Link>
                      <div className="text-xs text-stone-500">{r.owner?.name ?? 'No owner'}</div>
                    </td>
                    <td className={tdCls}>
                      <StatusPill status={r.status} />
                    </td>
                    <td className={`${tdCls} text-right`}>{fmtKes(r.todayRevenue, 0)}</td>
                    <td className={`${tdCls} text-right font-medium`}>{fmtKes(r.last30Revenue, 0)}</td>
                    <td className={tdCls}>
                      <ShareBar value={r.last30Revenue} max={maxRevenue} />
                    </td>
                    <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtAgo(r.lastSaleAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
