import type { Metadata } from 'next';
import Link from 'next/link';
import AddCustomerForm from '@/components/owner/AddCustomerForm';
import { Card, EmptyState, KpiCard, Notice, PageHeader, Pill, SectionTitle, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtAgo, fmtKes } from '@/lib/format';
import type { Customer } from '@/lib/types';

export const metadata: Metadata = { title: 'Customers' };

export default async function CustomersPage() {
  const res = await apiSafe<Customer[]>('/customers');
  const list = res.error === null ? res.data : [];
  // Biggest debts first, those who owe nothing last
  const sorted = [...list].sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
  const totalOwed = list.reduce((s, c) => s + Math.max(0, c.owed), 0);
  const owing = list.filter((c) => c.owed > 0).length;

  return (
    <>
      <PageHeader title="Customers" subtitle="Who buys on credit (deni) and what they owe" />

      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard tone={totalOwed > 0 ? 'warn' : 'default'} label="Owed to you" value={fmtKes(totalOwed, 0)} hint={`${owing} ${owing === 1 ? 'customer owes' : 'customers owe'} money`} />
            <KpiCard label="Customers" value={list.length} />
          </div>

          <SectionTitle>All customers</SectionTitle>
          <Card className="overflow-hidden">
            {sorted.length === 0 ? (
              <EmptyState title="No customers yet" hint="Add one below, or add them on the phone when selling on credit." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50">
                    <tr>
                      <th className={thCls}>Name</th>
                      <th className={thCls}>Phone</th>
                      <th className={`${thCls} text-right`}>Owes</th>
                      <th className={thCls}>Last activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {sorted.map((c) => (
                      <tr key={c.id}>
                        <td className={tdCls}>
                          <Link href={`/customers/${c.id}`} className="font-medium hover:text-brand-700 hover:underline">
                            {c.name}
                          </Link>
                        </td>
                        <td className={`${tdCls} text-stone-500`}>{c.phone ?? '—'}</td>
                        <td className={`${tdCls} text-right font-semibold`}>
                          {c.owed > 0 ? <span className="text-brand-700">{fmtKes(c.owed)}</span> : c.owed < 0 ? <Pill tone="green">Paid ahead {fmtKes(-c.owed)}</Pill> : <span className="text-stone-400">Nothing</span>}
                        </td>
                        <td className={`${tdCls} text-stone-500`}>{c.lastActivityAt ? fmtAgo(c.lastActivityAt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="mt-6">
            <AddCustomerForm />
          </div>
        </>
      )}
    </>
  );
}
