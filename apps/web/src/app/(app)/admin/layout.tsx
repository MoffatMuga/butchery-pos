import { requireRole } from '@/lib/server';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole('SUPER_ADMIN');
  return children;
}
