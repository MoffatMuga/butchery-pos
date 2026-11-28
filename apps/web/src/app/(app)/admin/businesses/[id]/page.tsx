import type { Metadata } from 'next';
import Link from 'next/link';
import BusinessActions from '@/components/admin/BusinessActions';
import RangeTabs, { parseDays } from '@/components/RangeTabs';
import StatsView from '@/components/StatsView';
import UserActions from '@/components/UserActions';
import { Card, Notice, PageHeader, Pill, SectionTitle, StatusPill, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtDateTime } from '@/lib/format';
import type { BusinessDetail, DailyStats } from '@/lib/types';

export const metadata: Metadata = { title: 'Business' };

export default async function BusinessDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const { id } = await params;
  const days = parseDays((await searchParams).days);

  const [biz, stats] = await Promise.all([
    apiSafe<BusinessDetail>(`/businesses/${id}`),
    apiSafe<DailyStats>(`/admin/stats/daily?businessId=${id}&days=${days}`),
  ]);
  if (biz.error !== null) {
    return (
      <>
        <Notice tone="error">{biz.error}</Notice>
        <Link href="/admin/businesses" className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">
          ← Back to businesses
        </Link>
      </>
    );
  }
  const b = biz.data;
  const ends = [b.trialEndsAt, b.paidUntil].filter((d): d is string => !!d).sort().pop() ?? null;
  const planText = !ends ? 'No expiry' : `${b.paidUntil && b.paidUntil === ends ? 'Paid until' : 'Trial ends'} ${fmtDateTime(ends)}${new Date(ends) < new Date() ? ' (ended)' : ''}`;

  return (
    <>
      <Link href="/admin/businesses" className="mb-3 inline-block text-sm text-stone-500 hover:text-brand-700">
        ← All businesses
      </Link>
      <PageHeader
        title={b.name}
        subtitle={`Registered ${fmtDateTime(b.createdAt)} · ${b._count.sales.toLocaleString('en-KE')} sales in total · ${planText}`}
        actions={
          <>
            <StatusPill status={b.status} />
          </>
        }
      />
      <div className="mb-6 flex justify-end">
        <BusinessActions id={b.id} name={b.name} status={b.status} />
      </div>

      <SectionTitle right={<RangeTabs basePath={`/admin/businesses/${b.id}`} current={days} />}>Sales</SectionTitle>
      {stats.error !== null ? <Notice tone="error">{stats.error}</Notice> : <StatsView stats={stats.data} />}

      <SectionTitle>People with access</SectionTitle>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-stone-200 bg-stone-50">
              <tr>
                <th className={thCls}>Name</th>
                <th className={thCls}>Phone (login)</th>
                <th className={thCls}>Role</th>
                <th className={thCls}>Status</th>
                <th className={`${thCls} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {b.users.map((u) => (
                <tr key={u.id}>
                  <td className={`${tdCls} font-medium`}>{u.name}</td>
                  <td className={tdCls}>{u.phone}</td>
                  <td className={tdCls}>{u.role === 'OWNER' ? 'Owner' : 'Cashier'}</td>
                  <td className={tdCls}>{u.active ? <Pill tone="green">Active</Pill> : <Pill tone="red">Switched off</Pill>}</td>
                  <td className={`${tdCls} text-right`}>
                    <UserActions endpoint={`businesses/${b.id}/users/${u.id}`} name={u.name} active={u.active} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
