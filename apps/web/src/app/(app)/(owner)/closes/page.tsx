import type { Metadata } from 'next';
import { Card, EmptyState, KpiCard, Notice, PageHeader, Pill, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtDayLong, fmtKes } from '@/lib/format';
import type { DayClose } from '@/lib/types';

export const metadata: Metadata = { title: 'Daily close' };

export default async function ClosesPage() {
  const res = await apiSafe<DayClose[]>('/closes');
  const rows = res.data ?? [];
  const short = rows.filter((r) => r.difference < 0);
  const totalShort = short.reduce((s, r) => s + -r.difference, 0);

  return (
    <>
      <PageHeader title="Daily close" subtitle="What each cashier counted in the till at the end of the day, last 30 days" />
      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard tone={totalShort > 0 ? 'warn' : 'default'} label="Missing cash" value={fmtKes(totalShort, 0)} hint={`${short.length} short ${short.length === 1 ? 'day' : 'days'}`} />
            <KpiCard label="Closes recorded" value={rows.length} />
          </div>

          <Card className="mt-4 overflow-hidden">
            {rows.length === 0 ? (
              <EmptyState title="No closes yet" hint="Cashiers close the day in the app, under My day." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50">
                    <tr>
                      <th className={thCls}>Day</th>
                      <th className={thCls}>Cashier</th>
                      <th className={`${thCls} text-right`}>Started with</th>
                      <th className={`${thCls} text-right`}>Cash sales</th>
                      <th className={`${thCls} text-right`}>Spent from till</th>
                      <th className={`${thCls} text-right`}>Expected</th>
                      <th className={`${thCls} text-right`}>Counted</th>
                      <th className={`${thCls} text-right`}>Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {rows.map((c) => (
                      <tr key={c.id}>
                        <td className={`${tdCls} whitespace-nowrap`}>{fmtDayLong(c.date)}</td>
                        <td className={`${tdCls} font-medium`}>
                          {c.cashier.name}
                          {c.note ? <div className="text-xs font-normal text-stone-500">{c.note}</div> : null}
                        </td>
                        <td className={`${tdCls} text-right`}>{fmtKes(c.openingFloat, 0)}</td>
                        <td className={`${tdCls} text-right`}>{fmtKes(c.cashSales + c.cashPayments, 0)}</td>
                        <td className={`${tdCls} text-right`}>{fmtKes(c.cashExpenses, 0)}</td>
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
        </>
      )}
    </>
  );
}
