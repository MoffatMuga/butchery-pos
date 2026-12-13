import type { Metadata } from 'next';
import StockActions from '@/components/owner/StockActions';
import { Card, EmptyState, Notice, PageHeader, Pill, SectionTitle, tdCls, thCls } from '@/components/ui';
import { redirect } from 'next/navigation';
import { apiSafe, getBranchSel, getSellByCount, getTracksStock, withBranch } from '@/lib/server';
import { fmtDateTime, fmtKg, fmtQty, fmtSignedKg } from '@/lib/format';
import type { BranchView, Movement, MovementType, StockRow } from '@/lib/types';

export const metadata: Metadata = { title: 'Stock' };

const TYPE_LABEL: Record<MovementType, string> = {
  OPENING: 'Opening stock',
  RESTOCK: 'Restock',
  SALE: 'Sale',
  WASTAGE: 'Wastage',
  ADJUSTMENT: 'Correction',
};

export default async function StockPage() {
  if (!(await getTracksStock())) redirect('/dashboard');
  const byCount = await getSellByCount();
  const [br, sel] = await Promise.all([apiSafe<BranchView[]>('/branches'), getBranchSel()]);
  const needsBranch = br.error === null && br.data.filter((b) => b.active).length > 1 && !sel;
  const [stock, moves] = await Promise.all([
    apiSafe<StockRow[]>(await withBranch('/stock')),
    apiSafe<Movement[]>(await withBranch('/stock/movements?limit=100')),
  ]);

  return (
    <>
      <PageHeader title="Stock" subtitle="What you have, what came in, what went out" />
      {stock.error !== null ? (
        <Notice tone="error">{stock.error}</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {stock.data.map((s) => (
              <div key={s.productId} className={`rounded-2xl border p-4 ${s.remainingKg <= 0 ? 'border-red-200 bg-red-50' : 'border-stone-200 bg-surface'}`}>
                <div className="text-sm font-medium">{s.name}</div>
                <div className="mt-2 text-3xl font-semibold tracking-tight">{fmtQty(s.remainingKg, byCount)}</div>
                <div className="mt-0.5 text-xs text-stone-500">left</div>
              </div>
            ))}
          </div>

          <SectionTitle>Record stock</SectionTitle>
          <StockActions stock={stock.data} byCount={byCount} needsBranch={needsBranch} />
        </>
      )}

      <SectionTitle>Recent movements</SectionTitle>
      {moves.error !== null ? (
        <Notice tone="error">{moves.error}</Notice>
      ) : (
        <Card className="overflow-hidden">
          {moves.data.length === 0 ? (
            <EmptyState title="Nothing recorded yet" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-stone-200 bg-stone-50">
                  <tr>
                    <th className={thCls}>When</th>
                    <th className={thCls}>Product</th>
                    <th className={thCls}>What</th>
                    <th className={`${thCls} text-right`}>{byCount ? 'Cylinders' : 'Kg'}</th>
                    <th className={thCls}>By</th>
                    <th className={thCls}>Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {moves.data.map((m) => (
                    <tr key={m.id}>
                      <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtDateTime(m.createdAt)}</td>
                      <td className={`${tdCls} font-medium`}>{m.product.name}</td>
                      <td className={tdCls}>
                        <Pill tone={m.type === 'SALE' ? 'gray' : m.kg < 0 ? 'amber' : 'green'}>{TYPE_LABEL[m.type]}</Pill>
                      </td>
                      <td className={`${tdCls} text-right font-medium ${m.kg < 0 ? 'text-stone-700' : 'text-emerald-700'}`}>{byCount ? (m.kg > 0 ? '+' : '') + Math.round(m.kg) : fmtSignedKg(m.kg)}</td>
                      <td className={`${tdCls} text-stone-500`}>{m.createdBy?.name ?? '—'}</td>
                      <td className={`${tdCls} text-stone-500`}>{m.note ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
