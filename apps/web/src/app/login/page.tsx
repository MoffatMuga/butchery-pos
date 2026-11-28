import type { Metadata } from 'next';
import Link from 'next/link';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-600 text-3xl">🥩</div>
          <h1 className="text-2xl font-semibold tracking-tight">Butchery POS</h1>
          <p className="mt-1 text-sm text-stone-500">Sign in to your dashboard</p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-sm text-stone-500">
          New here?{' '}
          <Link href="/signup" className="font-medium text-brand-700 hover:underline">
            Start a free 14-day trial
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-stone-400">Cashiers sign in on the mobile app.</p>
      </div>
    </div>
  );
}
