import type { Metadata } from 'next';
import Link from 'next/link';
import CustomerPaymentForm from '@/components/owner/CustomerPaymentForm';
import { Card, EmptyState, KpiCard, Notice, PageHeader, Pill, SectionTitle, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtDateTime, fmtKes } from '@/lib/format';
import type { CustomerStatement } from '@/lib/types';

export const metadata: Metadata = { title: 'Customer' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await apiSafe<CustomerStatement>(`/customers/${id}`);

  const back = (
    <Link href="/customers" className="mb-3 inline-block text-sm text-stone-500 hover:text-brand-700">
      ← All customers
    </Link>
  );
  if (res.error !== null) {
    return (
      <>
        {back}
        <Notice tone="error">{res.error}</Notice>
      </>
    );
  }
  const { customer, owed, entries } = res.data;

  return (
    <>
      {back}
      <PageHeader title={customer.name} subtitle={customer.phone ?? 'No phone number'} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone={owed > 0 ? 'brand' : 'default'} label={owed < 0 ? 'Paid ahead' : 'Owes'} value={fmtKes(Math.abs(owed))} />
      </div>

      <div className="mt-6">
        <CustomerPaymentForm customerId={customer.id} owed={Math.max(0, owed)} />
      </div>

      <SectionTitle>Statement</SectionTitle>
      <Card className="overflow-hidden">
        {entries.length === 0 ? (
          <EmptyState title="Nothing yet" hint="Credit sales and payments will show here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className={thCls}>When</th>
                  <th className={thCls}>What</th>
                  <th className={`${thCls} text-right`}>Amount</th>
                  <th className={`${thCls} text-right`}>Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {entries.map((e) => (
                  <tr key={`${e.type}-${e.id}`}>
                    <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtDateTime(e.at)}</td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-2">
                        <Pill tone={e.type === 'SALE' ? 'amber' : 'green'}>{e.type === 'SALE' ? 'Took on credit' : 'Paid'}</Pill>
                        <span className="font-medium">{e.label}</span>
                      </div>
                      {e.detail ? <div className="mt-0.5 text-xs text-stone-500">{e.detail}</div> : null}
                    </td>
                    <td className={`${tdCls} text-right font-medium ${e.amount < 0 ? 'text-emerald-700' : ''}`}>{e.amount < 0 ? '−' : '+'}{fmtKes(Math.abs(e.amount))}</td>
                    <td className={`${tdCls} text-right font-semibold`}>{fmtKes(e.balance)}</td>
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
