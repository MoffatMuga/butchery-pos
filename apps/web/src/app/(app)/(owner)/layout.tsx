import { requireRole } from '@/lib/server';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireRole('OWNER');
  return children;
}
