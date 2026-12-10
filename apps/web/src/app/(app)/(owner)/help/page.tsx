import type { Metadata } from 'next';
import HelpPanel from '@/components/owner/HelpPanel';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe, getSession } from '@/lib/server';
import type { SupportContact, TicketView } from '@/lib/types';

export const metadata: Metadata = { title: 'Help' };

export default async function HelpPage() {
  const session = await getSession();
  const [t, c] = await Promise.all([apiSafe<TicketView[]>('/support/tickets'), apiSafe<SupportContact>('/support/contact')]);
  return (
    <>
      <PageHeader title="Help" subtitle="Write to the Kilo Pay team" />
      {t.error !== null ? <Notice tone="error">{t.error}</Notice> : <HelpPanel contact={c.error === null ? c.data : null} tickets={t.data} shopName={session?.user.businessName ?? ''} />}
    </>
  );
}
