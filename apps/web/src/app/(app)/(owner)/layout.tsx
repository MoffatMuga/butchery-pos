import BranchBar from '@/components/owner/BranchBar';
import SubscriptionBanner from '@/components/owner/SubscriptionBanner';
import { apiSafe, getBranchSel, requireRole } from '@/lib/server';
import type { BranchView, Subscription } from '@/lib/types';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireRole('OWNER');
  const [me, br, sel] = await Promise.all([apiSafe<{ subscription: Subscription | null }>('/auth/me'), apiSafe<BranchView[]>('/branches'), getBranchSel()]);
  const branches = br.error === null ? br.data.filter((b) => b.active).map((b) => ({ id: b.id, name: b.name })) : [];
  return (
    <>
      {me.error === null ? <SubscriptionBanner sub={me.data.subscription} /> : null}
      <BranchBar branches={branches} selected={branches.some((b) => b.id === sel) ? sel : ''} />
      {children}
    </>
  );
}
