'use client';

import Link from 'next/link';
import { useState } from 'react';
import PasswordInput from '@/components/PasswordInput';
import { btnCls, inputCls, labelCls, Notice } from '@/components/ui';

async function post(path: string, body: unknown) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? 'Something went wrong. Try again.');
}

/** Owners: a 6-digit code goes to the email they confirmed, then they choose a new password. */
export default function ForgotForm({ initialPhone }: { initialPhone: string }) {
  const [step, setStep] = useState<'phone' | 'code' | 'done'>('phone');
  const [phone, setPhone] = useState(initialPhone);
  const [code, setCode] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const card = 'space-y-4 rounded-3xl border border-stone-200 bg-surface p-6 shadow-sm';

  if (step === 'done') {
    return (
      <div className={card}>
        <Notice tone="success">Your password is changed. Sign in with your email and the new password.</Notice>
        <Link href="/login" className={`${btnCls('primary')} block w-full text-center`}>Go to sign in</Link>
      </div>
    );
  }

  if (step === 'code') {
    return (
      <form
        className={card}
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await post('/api/auth/reset', { identifier: phone.trim(), code, newPassword: next });
            setStep('done');
          });
        }}
      >
        <Notice tone="info">If that email has an owner account with a confirmed email, a code is on its way. It works for 10 minutes. Check spam too.</Notice>
        <div>
          <label htmlFor="rcode" className={labelCls}>6-digit code</label>
          <input id="rcode" inputMode="numeric" autoComplete="one-time-code" className={inputCls} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" required />
        </div>
        <div>
          <label htmlFor="rnew" className={labelCls}>New password</label>
          <PasswordInput id="rnew" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={72} />
          <p className="mt-1 text-xs text-stone-500">At least 8 characters, with a letter and a number.</p>
        </div>
        <div>
          <label htmlFor="rconf" className={labelCls}>New password again</label>
          <PasswordInput id="rconf" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          {confirm && confirm !== next ? <p className="mt-1 text-xs text-amber-700">The passwords do not match yet.</p> : null}
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <button type="submit" disabled={busy || code.length !== 6 || next.length < 8 || next !== confirm} className={`${btnCls('primary')} w-full`}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
        <button type="button" disabled={busy} onClick={() => run(() => post('/api/auth/forgot', { identifier: phone.trim() }))} className="w-full text-center text-sm text-brand-700 hover:underline">
          Send a new code
        </button>
      </form>
    );
  }

  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await post('/api/auth/forgot', { identifier: phone.trim() });
          setStep('code');
        });
      }}
    >
      <p className="text-sm text-stone-600">Enter the email you sign in with. If it belongs to an owner with a confirmed email, we send a 6-digit code there.</p>
      <div>
        <label htmlFor="fphone" className={labelCls}>Email or phone number</label>
        <input id="fphone" type="text" inputMode="email" autoCapitalize="none" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="you@gmail.com" required autoFocus />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="submit" disabled={busy || phone.trim().length < 5} className={`${btnCls('primary')} w-full`}>
        {busy ? 'Sending…' : 'Send me a code'}
      </button>
      <p className="text-center text-xs text-stone-500">Cashiers cannot reset by email. Ask your shop owner to set a new password for you.</p>
      <p className="text-center text-sm"><Link href="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
    </form>
  );
}
