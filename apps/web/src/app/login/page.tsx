import type { Metadata } from 'next';
import Link from 'next/link';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <ThemeToggle floating />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo size={64} className="mx-auto mb-4" />
          <h1 className="text-2xl font-semibold tracking-tight">Kilo Pay POS</h1>
          <p className="mt-1 text-sm text-stone-500">Sign in to your dashboard</p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-sm text-stone-500">
          New here?{' '}
          <Link href="/signup" className="font-medium text-brand-700 hover:underline">
            Start a free 7-day trial
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-stone-400">Cashiers sign in on the mobile app with their phone number.</p>
      </div>
    </div>
  );
}
