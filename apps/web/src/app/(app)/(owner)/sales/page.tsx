import type { Metadata } from 'next';
import DateFilter from '@/components/owner/DateFilter';
import { Card, EmptyState, Notice, PageHeader, Pill } from '@/components/ui';
import { apiSafe, getSellByCount, TZ_OFFSET, withBranch } from '@/lib/server';
import { dayBoundsIso, fmtDateTime, fmtDayLong, fmtKes, fmtKg, fmtMoney, fmtQty, isDateParam, PAYMENT_LABEL, todayLocal } from '@/lib/format';
import type { SaleListItem } from '@/lib/types';

export const metadata: Metadata = { title: 'Sales' };

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const byCount = await getSellByCount();
  const today = todayLocal(TZ_OFFSET);
  const sp = await searchParams;
  const date = isDateParam(sp.date) && sp.date <= today ? sp.date : today;
  const { from, to } = dayBoundsIso(date, TZ_OFFSET);

  const res = await apiSafe<SaleListItem[]>(await withBranch(`/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=500`));
  const total = res.data?.reduce((s, x) => s + x.total, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Sales"
        subtitle={fmtDayLong(date)}
        actions={<DateFilter path="/sales" value={date} max={today} />}
      />

      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : res.data.length === 0 ? (
        <Card>
          <EmptyState title="No sales on this day" hint="Sales appear here once a cashier's phone has uploaded them." />
        </Card>
      ) : (
        <>
          <p className="mb-3 text-sm text-stone-500">
            {res.data.length} {res.data.length === 1 ? 'sale' : 'sales'} · <span className="font-medium text-ink">{fmtKes(total)}</span>
          </p>
          <div className="space-y-2">
            {res.data.map((s) => (
              <details key={s.id} className="group rounded-2xl border border-stone-200 bg-surface open:shadow-sm">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{s.receiptNo}</div>
                    <div className="truncate text-xs text-stone-500">
                      {fmtDateTime(s.createdAt)} · {s.cashier.name} · {PAYMENT_LABEL[s.paymentMethod] ?? s.paymentMethod}
                      {s.paymentMethod === 'CREDIT' && s.customer ? ` (${s.customer.name})` : ''}
                    </div>
                  </div>
                  {s.mpesaPaymentId ? <Pill tone="green">M-Pesa confirmed</Pill> : null}
                  {s.paymentMethod === 'CREDIT' ? <Pill tone="amber">Credit</Pill> : null}
                  <div className="text-sm font-semibold">{fmtKes(s.total)}</div>
                  <span aria-hidden className="text-stone-400 transition-transform group-open:rotate-90">
                    ›
                  </span>
                </summary>
                <div className="border-t border-stone-100 px-4 py-3">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-stone-100">
                      {s.items.map((i) => (
                        <tr key={i.id}>
                          <td className="py-1.5 font-medium">{i.productName}</td>
                          <td className="py-1.5 text-right text-stone-500">
                            {fmtQty(i.weightKg, byCount)} × {fmtMoney(i.pricePerKg)}
                          </td>
                          <td className="py-1.5 pl-4 text-right font-medium">{fmtMoney(i.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {s.paymentRef ? <div className="mt-2 text-xs text-stone-500">M-Pesa code: {s.paymentRef}</div> : null}
                  {s.device ? <div className="text-xs text-stone-400">Phone {s.device.code}</div> : null}
                </div>
              </details>
            ))}
          </div>
        </>
      )}
    </>
  );
}
