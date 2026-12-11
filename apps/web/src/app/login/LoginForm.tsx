'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import PasswordInput from '@/components/PasswordInput';
import { btnCls, inputCls, labelCls, Notice } from '@/components/ui';

/** Two steps: the phone number first (we check there is an account), then the password. */
export default function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'password'>('phone'); // 'phone' = the first step; it takes an email or a phone number
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);

  async function checkPhone(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNoAccount(false);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/check-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? 'Could not check that.');
      if (json.exists) setStep('password');
      else setNoAccount(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check that.');
    } finally {
      setBusy(false);
    }
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone.trim(), password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? 'Could not sign in.');
      router.replace(json.redirect ?? '/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
      setBusy(false);
    }
  }

  if (step === 'phone') {
    return (
      <form onSubmit={checkPhone} className="space-y-4 rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm">
        <div>
          <label htmlFor="phone" className={labelCls}>
            Email or phone number
          </label>
          <input
            id="phone"
            type="text"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="you@gmail.com"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setNoAccount(false);
            }}
            className={inputCls}
            autoFocus
            required
          />
        </div>
        {noAccount ? (
          <Notice tone="warn">
            No account uses this. Check it for a typo, or{' '}
            <Link href="/signup" className="font-semibold underline">
              create an account
            </Link>
            .
          </Notice>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <button type="submit" disabled={busy || !(phone.includes('@') ? /^\S+@\S+\.\S+$/.test(phone.trim()) : phone.replace(/\D/g, '').length >= 9)} className={`${btnCls('primary')} w-full`}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={signIn} className="space-y-4 rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm">
      <button
        type="button"
        onClick={() => {
          setStep('phone');
          setPassword('');
          setError(null);
        }}
        className="flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-brand-700"
      >
        <ArrowLeft size={14} /> {phone}
      </button>
      <div>
        <label htmlFor="password" className={labelCls}>
          Password
        </label>
        <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus required />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="submit" disabled={busy || !password} className={`${btnCls('primary')} w-full`}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="text-center text-xs text-stone-500">
        <Link href={`/forgot-password?phone=${encodeURIComponent(phone)}`} className="font-medium text-brand-700 hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
