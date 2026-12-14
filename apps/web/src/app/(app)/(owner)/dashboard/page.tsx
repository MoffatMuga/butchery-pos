import type { Metadata } from 'next';
import DateFilter from '@/components/owner/DateFilter';
import { EXPENSE_LABEL } from '@/lib/types';
import { Card, EmptyState, KpiCard, Notice, PageHeader, Pill, SectionTitle, tdCls, thCls } from '@/components/ui';
import { apiSafe, getSellByCount, getTracksStock, TZ_OFFSET, withBranch } from '@/lib/server';
import { fmtDayLong, fmtKes, fmtQty, fmtSignedKg, isDateParam, PAYMENT_LABEL, todayLocal } from '@/lib/format';
import type { DaySummary } from '@/lib/types';

export const metadata: Metadata = { title: 'Today' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const today = todayLocal(TZ_OFFSET);
  const sp = await searchParams;
  const date = isDateParam(sp.date) && sp.date <= today ? sp.date : today;

  const res = await apiSafe<DaySummary>(await withBranch(`/dashboard/summary?date=${date}`));
  const isToday = date === today;
  const tracksStock = await getTracksStock();
  const byCount = await getSellByCount();

  return (
    <>
      <PageHeader
        title={isToday ? 'Today' : fmtDayLong(date)}
        subtitle={isToday ? fmtDayLong(date) : 'Past day'}
        actions={<DateFilter path="/dashboard" value={date} max={today} />}
      />

      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <Content s={res.data} isToday={isToday} tracksStock={tracksStock} byCount={byCount} />
      )}
    </>
  );
}

function Content({ s, isToday, tracksStock, byCount }: { s: DaySummary; isToday: boolean; tracksStock: boolean; byCount: boolean }) {
  const fmtKg = (n: number) => fmtQty(n, byCount);
  const noProducts = s.products.length === 0;
  const lowKg = 5;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard tone="brand" label="Sales" value={fmtKes(s.totals.revenue, 0)} hint={`${s.totals.salesCount} ${s.totals.salesCount === 1 ? 'sale' : 'sales'}`} />
        <KpiCard label={byCount ? "Cylinders sold" : tracksStock ? "Kg sold" : "Kg washed"} value={fmtKg(s.totals.soldKg)} />
        <KpiCard label="Average sale" value={fmtKes(s.totals.salesCount ? s.totals.revenue / s.totals.salesCount : 0, 0)} />
        <KpiCard label="Spent" value={fmtKes(s.totals.expenses, 0)} hint={tracksStock ? "Stock bought and other costs" : "Costs of running the shop"} />
        <KpiCard tone={s.totals.profit < 0 ? 'warn' : 'default'} label="Profit" value={fmtKes(s.totals.profit, 0)} hint="Sales minus spending" />
        {tracksStock ? <KpiCard
          tone={s.totals.unaccountedKg > 0 ? 'warn' : 'default'}
          label="Missing stock"
          value={s.totals.unaccountedKg > 0 ? fmtKg(s.totals.unaccountedKg) : 'None'}
          hint={s.totals.unaccountedKg > 0 ? 'Found in a stock take' : 'Nothing unaccounted for'}
        /> : null}
      </div>

      {s.alerts.length > 0 ? (
        <div className="mt-4 space-y-2">
          {s.alerts.map((a, i) => (
            <Notice key={`${a.type}-${a.productId}-${i}`} tone="warn">
              {a.message}
            </Notice>
          ))}
        </div>
      ) : null}

      {tracksStock ? (<>
      <SectionTitle>{isToday ? 'Stock left right now' : 'Stock left at the end of the day'}</SectionTitle>
      {noProducts ? (
        <Card>
          <EmptyState title="No products yet" hint="Add your products and opening stock to see what is left." />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {s.products.filter((p) => p.active || p.closingKg !== 0).map((p) => {
            const out = p.closingKg <= 0;
            const low = !out && p.closingKg < lowKg;
            return (
              <div key={p.productId} className={`rounded-2xl border p-4 ${out ? 'border-red-200 bg-red-50' : low ? 'border-amber-200 bg-amber-50' : 'border-stone-200 bg-surface'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium">{p.name}</div>
                  {out ? <Pill tone="red">Out</Pill> : low ? <Pill tone="amber">Low</Pill> : null}
                </div>
                <div className="mt-2 text-3xl font-semibold tracking-tight">{fmtKg(p.closingKg)}</div>
                <div className="mt-0.5 text-xs text-stone-500">
                  {fmtKg(p.soldKg)} sold · {fmtKes(p.revenue, 0)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle>Where the stock went</SectionTitle>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-stone-200 bg-stone-50">
              <tr>
                <th className={thCls}>Product</th>
                <th className={`${thCls} text-right`}>Started with</th>
                <th className={`${thCls} text-right`}>Added</th>
                <th className={`${thCls} text-right`}>Sold</th>
                <th className={`${thCls} text-right`}>Wastage</th>
                <th className={`${thCls} text-right`}>Corrections</th>
                <th className={`${thCls} text-right`}>Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {s.products.map((p) => (
                <tr key={p.productId} className={p.active ? '' : 'text-stone-400'}>
                  <td className={`${tdCls} font-medium`}>{p.name}</td>
                  <td className={`${tdCls} text-right`}>{fmtKg(p.startKg)}</td>
                  <td className={`${tdCls} text-right`}>{p.addedKg ? fmtSignedKg(p.addedKg) : '—'}</td>
                  <td className={`${tdCls} text-right`}>{p.soldKg ? fmtKg(p.soldKg) : '—'}</td>
                  <td className={`${tdCls} text-right`}>{p.wastageKg ? fmtKg(p.wastageKg) : '—'}</td>
                  <td className={`${tdCls} text-right ${p.adjustmentKg < 0 ? 'text-red-700' : ''}`}>{p.adjustmentKg ? fmtSignedKg(p.adjustmentKg) : '—'}</td>
                  <td className={`${tdCls} text-right font-semibold`}>{fmtKg(p.closingKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      </>) : null}

      <SectionTitle>Cash count at closing</SectionTitle>
      <Card className="overflow-hidden">
        {s.closes.length === 0 ? (
          <EmptyState title={isToday ? 'Not closed yet' : 'No cash count for this day'} hint="Cashiers count the till in the app under My day." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className={thCls}>Cashier</th>
                  <th className={`${thCls} text-right`}>Expected</th>
                  <th className={`${thCls} text-right`}>Counted</th>
                  <th className={`${thCls} text-right`}>Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {s.closes.map((c) => (
                  <tr key={c.id}>
                    <td className={`${tdCls} font-medium`}>{c.cashier.name}</td>
                    <td className={`${tdCls} text-right`}>{fmtKes(c.expectedCash)}</td>
                    <td className={`${tdCls} text-right`}>{fmtKes(c.countedCash)}</td>
                    <td className={`${tdCls} text-right`}>
                      {c.difference === 0 ? <Pill tone="green">Balanced</Pill> : <Pill tone={c.difference < 0 ? 'red' : 'amber'}>{c.difference < 0 ? 'Short' : 'Over'} {fmtKes(Math.abs(c.difference))}</Pill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {s.expenses.length > 0 ? (
        <>
          <SectionTitle>Spending</SectionTitle>
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {s.expenses.map((x) => (
                  <tr key={x.id}>
                    <td className={`${tdCls} font-medium`}>{EXPENSE_LABEL[x.category]}{x.description ? <span className="font-normal text-stone-500"> · {x.description}</span> : null}</td>
                    <td className={`${tdCls} text-stone-500`}>{x.createdBy.name}</td>
                    <td className={`${tdCls} text-right font-medium`}>{fmtKes(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : null}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-semibold">By cashier</h2>
          <Card className="overflow-hidden">
            {s.byCashier.length === 0 ? (
              <EmptyState title="No sales yet" />
            ) : (
              <table className="w-full text-sm">
                <tbody className="divide-y divide-stone-100">
                  {s.byCashier.map((c) => (
                    <tr key={c.cashierId}>
                      <td className={`${tdCls} font-medium`}>{c.name}</td>
                      <td className={`${tdCls} text-right text-stone-500`}>{c.salesCount} sales</td>
                      <td className={`${tdCls} text-right font-medium`}>{fmtKes(c.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
        <div>
          <h2 className="mb-3 text-base font-semibold">By payment</h2>
          <Card className="overflow-hidden">
            {s.byPayment.length === 0 ? (
              <EmptyState title="No sales yet" />
            ) : (
              <table className="w-full text-sm">
                <tbody className="divide-y divide-stone-100">
                  {s.byPayment.map((p) => (
                    <tr key={p.paymentMethod}>
                      <td className={`${tdCls} font-medium`}>{PAYMENT_LABEL[p.paymentMethod] ?? p.paymentMethod}</td>
                      <td className={`${tdCls} text-right text-stone-500`}>{p.salesCount} sales</td>
                      <td className={`${tdCls} text-right font-medium`}>{fmtKes(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
