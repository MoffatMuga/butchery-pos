import type { Metadata } from 'next';
import PendingPayments from '@/components/admin/PendingPayments';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import type { PendingRequest } from '@/lib/types';

export const metadata: Metadata = { title: 'Payments' };

export default async function PaymentsPage() {
  const res = await apiSafe<PendingRequest[]>('/subscription/requests/pending');
  return (
    <>
      <PageHeader title="Payments" subtitle="Subscription payments waiting for you to confirm" />
      {res.error !== null ? <Notice tone="error">{res.error}</Notice> : <PendingPayments rows={res.data} />}
    </>
  );
}
