import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { getSession } from '@/lib/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  return <AppShell user={session.user}>{children}</AppShell>;
}
