import type { Metadata } from 'next';
import StatementPanel from '@/components/owner/StatementPanel';
import { PageHeader } from '@/components/ui';
import { TZ_OFFSET } from '@/lib/server';
import { todayLocal } from '@/lib/format';

export const metadata: Metadata = { title: 'Statements' };

export default function StatementsPage() {
  return (
    <>
      <PageHeader title="Statements" subtitle="Download your sales, expenses and cash counts for any period as a PDF" />
      <StatementPanel today={todayLocal(TZ_OFFSET)} />
    </>
  );
}
