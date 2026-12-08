import type { Metadata } from 'next';
import BranchesManager from '@/components/owner/BranchesManager';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import type { BranchView, SubscriptionOverview } from '@/lib/types';

export const metadata: Metadata = { title: 'Branches' };

export default async function BranchesPage() {
  const res = await apiSafe<BranchView[]>('/branches');
  const sub = await apiSafe<SubscriptionOverview>('/subscription');
  const canAdd = sub.error !== null ? true : sub.data.canAddBranch !== false;
  return (
    <>
      <PageHeader title="Branches" subtitle="Your shop locations and how each is selling" />
      {res.error !== null ? <Notice tone="error">{res.error}</Notice> : <BranchesManager branches={res.data} canAdd={canAdd} />}
    </>
  );
}
