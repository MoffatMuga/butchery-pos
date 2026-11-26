import type { Metadata } from 'next';
import Link from 'next/link';
import NewBusinessForm from '@/components/admin/NewBusinessForm';
import { Card, EmptyState, Notice, PageHeader, StatusPill, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtAgo, fmtDateTime, fmtKes } from '@/lib/format';
import type { Overview } from '@/lib/types';

export const metadata: Metadata = { title: 'Businesses' };

export default async function BusinessesPage() {
  const ov = await apiSafe<Overview>('/admin/overview');

  return (
    <>
      <PageHeader title="Businesses" subtitle="Register businesses and manage their access" />
      <NewBusinessForm />

      {ov.error !== null ? (
        <Notice tone="error">{ov.error}</Notice>
      ) : (
        <Card className="overflow-hidden">
          {ov.data.rows.length === 0 ? (
            <EmptyState title="No businesses yet" hint="Use “Register a business” above to add the first one." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-stone-200 bg-stone-50">
                  <tr>
                    <th className={thCls}>Business</th>
                    <th className={thCls}>Owner</th>
                    <th className={thCls}>Status</th>
                    <th className={`${thCls} text-right`}>Last 30 days</th>
                    <th className={thCls}>Last sale</th>
                    <th className={thCls}>Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {ov.data.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-stone-50">
                      <td className={tdCls}>
                        <Link href={`/admin/businesses/${r.id}`} className="font-medium hover:text-brand-700 hover:underline">
                          {r.name}
                        </Link>
                        <div className="text-xs text-stone-500">
                          {r.userCount} {r.userCount === 1 ? 'user' : 'users'} · {r.productCount} products
                        </div>
                      </td>
                      <td className={tdCls}>
                        {r.owner ? (
                          <>
                            <div>{r.owner.name}</div>
                            <div className="text-xs text-stone-500">{r.owner.phone}</div>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={tdCls}>
                        <StatusPill status={r.status} />
                      </td>
                      <td className={`${tdCls} text-right font-medium`}>{fmtKes(r.last30Revenue, 0)}</td>
                      <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtAgo(r.lastSaleAt)}</td>
                      <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtDateTime(r.createdAt)}</td>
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
