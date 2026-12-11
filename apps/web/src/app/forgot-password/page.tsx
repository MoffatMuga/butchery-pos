import type { Metadata } from 'next';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import ForgotForm from './ForgotForm';

export const metadata: Metadata = { title: 'Reset password' };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ phone?: string }> }) {
  const { phone } = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <ThemeToggle floating />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo size={64} className="mx-auto mb-4" />
          <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
        </div>
        <ForgotForm initialPhone={phone ?? ''} />
      </div>
    </div>
  );
}
