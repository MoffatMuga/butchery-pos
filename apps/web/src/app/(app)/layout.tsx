import { redirect } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { apiSafe, getSession } from '@/lib/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/login');
  // the profile picture is too big for the login cookie, so it is fetched here
  const me = await apiSafe<{ avatar: string | null; tracksStock?: boolean }>('/auth/me');
  return (
    <AppShell user={session.user} avatar={me.error === null ? me.data.avatar : null} tracksStock={me.error === null ? me.data.tracksStock !== false : true}>
      {children}
    </AppShell>
  );
}
