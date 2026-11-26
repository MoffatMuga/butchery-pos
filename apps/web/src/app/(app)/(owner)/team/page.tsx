import type { Metadata } from 'next';
import AddEmployeeForm from '@/components/owner/AddEmployeeForm';
import UserActions from '@/components/UserActions';
import { Card, EmptyState, Notice, PageHeader, Pill, SectionTitle, tdCls, thCls } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import { fmtDateTime } from '@/lib/format';
import type { TeamUser } from '@/lib/types';

export const metadata: Metadata = { title: 'Team' };

export default async function TeamPage() {
  const res = await apiSafe<TeamUser[]>('/users');
  const cashiers = res.data?.filter((u) => u.role === 'EMPLOYEE') ?? [];
  const owners = res.data?.filter((u) => u.role === 'OWNER') ?? [];

  return (
    <>
      <PageHeader title="Team" subtitle="Cashiers who sell on the mobile app" />
      <AddEmployeeForm />

      <SectionTitle>Cashiers</SectionTitle>
      {res.error !== null ? (
        <Notice tone="error">{res.error}</Notice>
      ) : (
        <>
          <Card className="overflow-hidden">
            {cashiers.length === 0 ? (
              <EmptyState title="No cashiers yet" hint="Add one above. They sign in on the mobile app with their phone number and password." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50">
                    <tr>
                      <th className={thCls}>Name</th>
                      <th className={thCls}>Phone (login)</th>
                      <th className={thCls}>Status</th>
                      <th className={thCls}>Added</th>
                      <th className={`${thCls} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {cashiers.map((u) => (
                      <tr key={u.id}>
                        <td className={`${tdCls} font-medium`}>{u.name}</td>
                        <td className={tdCls}>{u.phone}</td>
                        <td className={tdCls}>{u.active ? <Pill tone="green">Active</Pill> : <Pill tone="red">Switched off</Pill>}</td>
                        <td className={`${tdCls} whitespace-nowrap text-stone-500`}>{fmtDateTime(u.createdAt)}</td>
                        <td className={`${tdCls} text-right`}>
                          <UserActions endpoint={`users/${u.id}`} name={u.name} active={u.active} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {owners.length > 0 ? (
            <p className="mt-4 text-xs text-stone-500">
              Owner account{owners.length > 1 ? 's' : ''}: {owners.map((o) => `${o.name} (${o.phone})`).join(', ')}. To change an owner's password, contact the platform admin.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
