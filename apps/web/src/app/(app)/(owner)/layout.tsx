import Link from 'next/link';
import BranchBar from '@/components/owner/BranchBar';
import SubscriptionBanner from '@/components/owner/SubscriptionBanner';
import { apiSafe, getBranchSel, requireRole } from '@/lib/server';
import type { BranchView, Subscription } from '@/lib/types';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireRole('OWNER');
  const [me, br, sel] = await Promise.all([apiSafe<{ subscription: Subscription | null; emailVerified?: boolean }>('/auth/me'), apiSafe<BranchView[]>('/branches'), getBranchSel()]);
  const branches = br.error === null ? br.data.filter((b) => b.active).map((b) => ({ id: b.id, name: b.name })) : [];
  return (
    <>
      {me.error === null ? <SubscriptionBanner sub={me.data.subscription} /> : null}
      {me.error === null && me.data.emailVerified === false ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Confirm your email so you can reset your password if you forget it.{' '}
          <Link href="/settings" className="font-semibold underline">Confirm now</Link>
        </div>
      ) : null}
      <BranchBar branches={branches} selected={branches.some((b) => b.id === sel) ? sel : ''} />
      {children}
    </>
  );
}
