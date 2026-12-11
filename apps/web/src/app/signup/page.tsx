import type { Metadata } from 'next';
import Link from 'next/link';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { getSession } from '@/lib/server';
import SignupForm from './SignupForm';

export const metadata: Metadata = { title: 'Create your account' };

export default async function SignupPage() {
  // an owner who stopped half way carries on from where they were
  const session = await getSession();
  const pending = session?.user.role === 'OWNER' && !session.user.businessId ? session.user : null;
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <ThemeToggle floating />
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Logo size={64} className="mx-auto mb-4" />
          <h1 className="text-2xl font-semibold tracking-tight">Start your free trial</h1>
          <p className="mt-1 text-sm text-stone-500">Weigh, sell, print and track stock. 7 days free, no card needed.</p>
        </div>
        <SignupForm initialStep={pending ? (pending.emailVerified ? 'shop' : 'verify') : 'account'} initialEmail={pending?.email ?? ''} />
        <p className="mt-6 text-center text-sm text-stone-500">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
