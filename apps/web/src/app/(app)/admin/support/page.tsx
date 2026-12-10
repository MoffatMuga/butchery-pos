import type { Metadata } from 'next';
import SupportInbox from '@/components/admin/SupportInbox';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe } from '@/lib/server';
import type { AdminTicket } from '@/lib/types';

export const metadata: Metadata = { title: 'Support' };

export default async function SupportPage() {
  const res = await apiSafe<AdminTicket[]>('/support/admin');
  return (
    <>
      <PageHeader title="Support" subtitle="Requests from shop owners" />
      {res.error !== null ? <Notice tone="error">{res.error}</Notice> : <SupportInbox rows={res.data} />}
    </>
  );
}
