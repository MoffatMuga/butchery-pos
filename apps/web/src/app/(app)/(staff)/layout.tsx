import OwnerLayout from '../(owner)/layout';
import { getSession } from '@/lib/server';

/** Pages both owners and cashiers may open. Owners get the usual owner bars; cashiers get just the page. */
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session?.user.role === 'EMPLOYEE') return <>{children}</>;
  return <OwnerLayout>{children}</OwnerLayout>;
}
