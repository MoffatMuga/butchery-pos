import type { Metadata } from 'next';
import Link from 'next/link';
import SalesChart from '@/components/SalesChart';
import { Card, EmptyState, KpiCard, Notice, PageHeader, SectionTitle, ShareBar, StatusPill, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtAgo, fmtKes } from '@/lib/format';
import type { DailyStats, Overview } from '@/lib/types';

export const metadata: Metadata = { title: 'Overview' };

export default async function AdminOverview() {
  const [ov, stats] = await Promise.all([
    apiSafe<Overview>('/admin/overview'),
    apiSafe<DailyStats>('/admin/stats/daily?days=30'),
  ]);
  if (ov.error !== null) return <Notice tone="error">{ov.error}</Notice>;

  const o = ov.data;
  const maxRevenue = Math.max(0, ...o.rows.map((r) => r.last30Revenue));

  return (
    <>
      <PageHeader title="Overview" subtitle="All businesses on the platform" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Businesses" value={o.businesses.total} hint={`${o.businesses.active} active${o.businesses.suspended ? ` · ${o.businesses.suspended} suspended` : ''}`} />
        <KpiCard tone="brand" label="Sales today" value={fmtKes(o.today.revenue, 0)} hint={`${o.today.salesCount} sales`} />
        <KpiCard label="Last 30 days" value={fmtKes(o.last30.revenue, 0)} hint={`${o.last30.salesCount} sales`} />
        <KpiCard label="Average per business" value={fmtKes(o.businesses.active ? o.last30.revenue / o.businesses.active : 0, 0)} hint="Last 30 days, active businesses" />
      </div>

      <Card className="mt-4 p-4 sm:p-5">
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
