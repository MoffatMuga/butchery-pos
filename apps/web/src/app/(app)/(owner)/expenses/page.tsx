import type { Metadata } from 'next';
import DateFilter from '@/components/owner/DateFilter';
import AddExpenseForm from '@/components/owner/AddExpenseForm';
import { Card, EmptyState, KpiCard, Notice, PageHeader, Pill, tdCls, thCls } from '@/components/ui';
import { apiSafe, getTracksStock, TZ_OFFSET, withBranch } from '@/lib/server';
import { dayBoundsIso, fmtDateTime, fmtDayLong, fmtKes, fmtKg, isDateParam, todayLocal } from '@/lib/format';
import { EXPENSE_LABEL, type Expense, type Product } from '@/lib/types';

export const metadata: Metadata = { title: 'Expenses' };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const today = todayLocal(TZ_OFFSET);
  const sp = await searchParams;
  const date = isDateParam(sp.date) && sp.date <= today ? sp.date : today;
  const { from, to } = dayBoundsIso(date, TZ_OFFSET);

  const [res, products] = await Promise.all([
    apiSafe<Expense[]>(await withBranch(`/expenses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=500`)),
    apiSafe<Product[]>('/products'),
  ]);
  const tracksStock = await getTracksStock();
  const total = res.data?.reduce((s, x) => s + x.amount, 0) ?? 0;

  return (
    <>
      <PageHeader title="Expenses" subtitle={`${fmtDayLong(date)} · ${tracksStock ? 'stock bought and other costs' : 'costs of running the shop'}`} actions={<DateFilter path="/expenses" value={date} max={today} />} />

      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard tone="brand" label="Spent this day" value={fmtKes(total, 0)} hint={`${res.data.length} ${res.data.length === 1 ? 'entry' : 'entries'}`} />
          </div>

          <Card className="mt-4 overflow-hidden">
            {res.data.length === 0 ? (
              <EmptyState title="Nothing spent on this day" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50">
                    <tr>
                      <th className={thCls}>Time</th>
                      <th className={thCls}>What for</th>
                      <th className={thCls}>By</th>
                      <th className={`${thCls} text-right`}>Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {res.data.map((x) => (
                      <tr key={x.id}>
                        <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtDateTime(x.createdAt)}</td>
                        <td className={tdCls}>
                          <span className="font-medium">{EXPENSE_LABEL[x.category]}</span>
                          {x.product && x.kg ? <span className="text-stone-500"> · {x.product.name} {fmtKg(x.kg)}</span> : null}
                          {x.description ? <span className="text-stone-500"> · {x.description}</span> : null}{' '}
                          {x.paidFromCash ? <Pill tone="gray">From till</Pill> : null}
                        </td>
                        <td className={`${tdCls} text-stone-500`}>{x.createdBy.name}</td>
                        <td className={`${tdCls} text-right font-medium`}>{fmtKes(x.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="mt-6">
            <AddExpenseForm products={products.data ?? []} tracksStock={tracksStock} />
          </div>
        </>
      )}
    </>
  );
}
