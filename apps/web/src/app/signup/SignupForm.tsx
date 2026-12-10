'use client';

import Link from 'next/link';
import PasswordInput from '@/components/PasswordInput';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import { SHOP_TYPES } from '@/lib/types';

type Step = 'account' | 'verify' | 'shop';

async function post(path: string, body: unknown) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? 'Something went wrong. Try again.');
  return json as Record<string, unknown>;
}

const card = 'space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm';

/** Three steps: your name, email and password; the emailed code; then the shop. The dashboard opens after step 3. */
export default function SignupForm({ initialStep = 'account', initialEmail = '' }: { initialStep?: Step; initialEmail?: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // step 1
  const [ownerName, setOwnerName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  // step 2
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(initialStep === 'verify' ? 0 : 60);
  // step 3
  const [shopType, setShopType] = useState<string>('BUTCHERY');
  const [shopName, setShopName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const strong = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const createAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError('The two passwords do not match.');
    void run(async () => {
      await post('/api/auth/signup', { ownerName, email, password, acceptTerms: accepted });
      setWait(60);
      setStep('verify');
    });
  };

  const confirmCode = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await post('/api/auth/verify', { code });
      setStep('shop');
    });
  };

  const sendAgain = () =>
    run(async () => {
      await call('POST', 'auth/email/send-code', {});
      setNote(`A new code is on its way to ${email || 'your email'}. Check spam too.`);
      setWait(60);
    });

  const createShop = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const json = await post('/api/auth/shop', { shopType, shopName, branchName, location, phone });
      router.replace((json.redirect as string) ?? '/dashboard');
      router.refresh();
    });
  };

  if (step === 'verify') {
    return (
      <form onSubmit={confirmCode} className={card}>
        <p className="text-xs text-stone-500">Step 2 of 3</p>
        <h2 className="text-lg font-semibold">Confirm your email</h2>
        <p className="text-sm text-stone-600">
          We sent a 6-digit code to <span className="font-medium">{email || 'your email'}</span>. It works for 10 minutes. Check spam too.
        </p>
        <div>
          <label htmlFor="vcode" className={labelCls}>Code</label>
          <input id="vcode" inputMode="numeric" autoComplete="one-time-code" className={inputCls} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" required autoFocus />
        </div>
        {note ? <Notice tone="success">{note}</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <button type="submit" disabled={busy || code.length !== 6} className={`${btnCls('primary')} w-full`}>
          {busy ? 'Checking…' : 'Confirm email'}
        </button>
        <button type="button" disabled={busy || wait > 0} onClick={sendAgain} className="w-full text-center text-sm text-brand-700 hover:underline disabled:text-stone-400 disabled:no-underline">
          {wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'}
        </button>
        <p className="text-center text-xs text-stone-500">
          Wrong email? <a href="/api/auth/logout" className="text-brand-700 underline">Start again</a>
        </p>
      </form>
    );
  }

  if (step === 'shop') {
    return (
      <form onSubmit={createShop} className={card}>
        <p className="text-xs text-stone-500">Step 3 of 3</p>
        <h2 className="text-lg font-semibold">Set up your shop</h2>
        <fieldset>
          <legend className={labelCls}>What do you sell?</legend>
          <div className="grid grid-cols-2 gap-2">
            {SHOP_TYPES.map((t) => (
              <button
                type="button"
                key={t.value}
                onClick={() => setShopType(t.value)}
                aria-pressed={shopType === t.value}
                className={`rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  shopType === t.value ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-stone-300 text-stone-700 hover:bg-stone-50'
                }`}
              >
                <span aria-hidden>{t.emoji}</span> {t.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="shop" className={labelCls}>Shop name</label>
          <input id="shop" className={inputCls} value={shopName} onChange={(e) => setShopName(e.target.value)} required minLength={2} maxLength={60} autoComplete="organization" />
        </div>
        <div>
          <label htmlFor="branch" className={labelCls}>Branch name</label>
          <input id="branch" className={inputCls} value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Main branch" maxLength={60} />
          <p className="mt-1 text-xs text-stone-500">Your first branch. Leave it empty to call it Main branch.</p>
        </div>
        <div>
          <label htmlFor="loc" className={labelCls}>Town or area</label>
          <input id="loc" className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Homa Bay town" required minLength={2} maxLength={80} />
        </div>
        <div>
          <label htmlFor="sphone" className={labelCls}>Shop phone number</label>
          <input id="sphone" type="tel" inputMode="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" required />
          <p className="mt-1 text-xs text-stone-500">Printed on every receipt, so customers can reach you.</p>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <button type="submit" disabled={busy || shopName.trim().length < 2 || location.trim().length < 2 || phone.replace(/\D/g, '').length < 9} className={`${btnCls('primary')} w-full`}>
          {busy ? 'Creating your shop…' : 'Create my shop'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={createAccount} className={card}>
      <p className="text-xs text-stone-500">Step 1 of 3</p>
      <div>
        <label htmlFor="owner" className={labelCls}>Your name</label>
        <input id="owner" className={inputCls} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required minLength={2} maxLength={60} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="semail" className={labelCls}>Email</label>
        <input id="semail" type="email" autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" required maxLength={120} />
        <p className="mt-1 text-xs text-stone-500">You will sign in with this email. We send a code to it next.</p>
      </div>
      <div>
        <label htmlFor="spass" className={labelCls}>Password</label>
        <PasswordInput id="spass" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72} />
        <p className={`mt-1 text-xs ${password && !strong ? 'text-amber-700' : 'text-stone-500'}`}>At least 8 characters, with letters and numbers.</p>
        <label htmlFor="spass2" className={labelCls}>Confirm password</label>
        <PasswordInput id="spass2" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required maxLength={72} />
        {confirm && confirm !== password ? <p className="mt-1 text-xs text-amber-700">Passwords do not match yet.</p> : null}
      </div>
      <label className="flex items-start gap-2 text-sm text-stone-600">
        <input type="checkbox" className="mt-1" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        <span>
          I agree to the <Link href="/terms" className="text-brand-700 underline">terms</Link> and <Link href="/privacy" className="text-brand-700 underline">privacy policy</Link>.
        </span>
      </label>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="submit" disabled={busy || ownerName.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim()) || !strong || confirm !== password || !accepted} className={`${btnCls('primary')} w-full`}>
        {busy ? 'Creating your account…' : 'Continue'}
      </button>
    </form>
  );
}
