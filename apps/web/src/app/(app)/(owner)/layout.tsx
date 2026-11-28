import SubscriptionBanner from '@/components/owner/SubscriptionBanner';
import { apiSafe, requireRole } from '@/lib/server';
import type { Subscription } from '@/lib/types';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireRole('OWNER');
  const me = await apiSafe<{ subscription: Subscription | null }>('/auth/me');
  return (
    <>
      {me.error === null ? <SubscriptionBanner sub={me.data.subscription} /> : null}
      {children}
    </>
  );
}
