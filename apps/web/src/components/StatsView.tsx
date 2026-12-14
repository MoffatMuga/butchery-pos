import Link from 'next/link';
import SalesChart from '@/components/SalesChart';
import { Card, EmptyState, KpiCard, SectionTitle, ShareBar, StatusPill, tdCls, thCls } from '@/components/ui';
import { fmtDayLong, fmtDayShort, fmtKes, fmtKg } from '@/lib/format';
import type { DailyStats } from '@/lib/types';

/** The sales-per-day graph with its summary figures. Used by the owner's and the super admin's Statistics pages. */
export default function StatsView({ stats, showBusinesses = false }: { stats: DailyStats; showBusinesses?: boolean }) {
  const { totals } = stats;
  const maxBiz = Math.max(0, ...stats.byBusiness.map((b) => b.revenue));
  const maxProduct = Math.max(0, ...stats.topProducts.map((p) => p.revenue));

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard tone="brand" label={`Sales, last ${stats.days} days`} value={fmtKes(totals.revenue, 0)} hint={`${fmtDayShort(stats.from)} to ${fmtDayShort(stats.to)}`} />
        <KpiCard label="Number of sales" value={totals.salesCount.toLocaleString('en-KE')} hint={`Average ${fmtKes(totals.averageSale, 0)} per sale`} />
        <KpiCard label="Kg sold" value={fmtKg(totals.soldKg)} />
        <KpiCard label={`Spent, last ${stats.days} days`} value={fmtKes(totals.expenses, 0)} hint="Stock bought and other costs" />
        <KpiCard
          tone={totals.profit < 0 ? 'warn' : 'default'}
          label="Profit"
          value={fmtKes(totals.profit, 0)}
          hint="Sales minus what you spent"
        />
        <KpiCard
          label="Best day"
          value={totals.bestDay ? fmtKes(totals.bestDay.revenue, 0) : '—'}
          hint={totals.bestDay ? fmtDayLong(totals.bestDay.date) : 'No sales yet'}
        />
      </div>

      <Card className="mt-4 p-4 sm:p-5">
        <h2 className="mb-3 text-base font-semibold">Sales per day</h2>
        <SalesChart data={stats.daily} />
      </Card>

      {showBusinesses ? (
        <>
          <SectionTitle>By business</SectionTitle>
          <Card className="overflow-hidden">
            {stats.byBusiness.length === 0 ? (
              <EmptyState title="No sales in this period" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50">
                    <tr>
                      <th className={thCls}>Business</th>
                      <th className={`${thCls} text-right`}>Sales (KES)</th>
                      <th className={`${thCls} text-right`}>Number of sales</th>
                      <th className={thCls}>Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {stats.byBusiness.map((b) => (
                      <tr key={b.businessId}>
                        <td className={tdCls}>
                          <Link href={`/admin/businesses/${b.businessId}`} className="font-medium hover:text-brand-700 hover:underline">
                            {b.name}
                          </Link>{' '}
                          {b.status === 'SUSPENDED' ? <StatusPill status={b.status} /> : null}
                        </td>
                        <td className={`${tdCls} text-right font-medium`}>{fmtKes(b.revenue)}</td>
                        <td className={`${tdCls} text-right`}>{b.salesCount}</td>
                        <td className={tdCls}>
                          <ShareBar value={b.revenue} max={maxBiz} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}

      <SectionTitle>Best sellers</SectionTitle>
      <Card className="overflow-hidden">
        {stats.topProducts.length === 0 ? (
          <EmptyState title="No sales in this period" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className={thCls}>Product</th>
                  <th className={`${thCls} text-right`}>Kg sold</th>
                  <th className={`${thCls} text-right`}>Sales (KES)</th>
                  <th className={thCls}>Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {stats.topProducts.map((p) => (
                  <tr key={p.productId}>
                    <td className={tdCls}>
                      <span className="font-medium">{p.name}</span>
                      {p.businessName ? <span className="text-stone-500"> · {p.businessName}</span> : null}
                    </td>
                    <td className={`${tdCls} text-right`}>{fmtKg(p.soldKg)}</td>
                    <td className={`${tdCls} text-right font-medium`}>{fmtKes(p.revenue)}</td>
                    <td className={tdCls}>
                      <ShareBar value={p.revenue} max={maxProduct} />
                    </td>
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
