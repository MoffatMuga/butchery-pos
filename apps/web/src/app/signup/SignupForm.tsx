'use client';

import Link from 'next/link';
import PasswordInput from '@/components/PasswordInput';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, inputCls, labelCls, Notice } from '@/components/ui';
import { SHOP_TYPES } from '@/lib/types';

export default function SignupForm() {
  const router = useRouter();
  const [shopType, setShopType] = useState<string>('BUTCHERY');
  const [shopName, setShopName] = useState('');
  const [location, setLocation] = useState('');
  const [email, setEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strong = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopName, shopType, location, email, ownerName, phone, password, acceptTerms: accepted }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? 'Could not create the account.');
      router.replace('/products');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the account.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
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
        <label htmlFor="loc" className={labelCls}>Shop location</label>
        <input id="loc" className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Town or area, e.g. Homa Bay town" required minLength={2} maxLength={80} />
      </div>
      <div>
        <label htmlFor="owner" className={labelCls}>Your name</label>
        <input id="owner" className={inputCls} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required minLength={2} maxLength={60} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="semail" className={labelCls}>Your email</label>
        <input id="semail" type="email" autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" required maxLength={120} />
        <p className="mt-1 text-xs text-stone-500">You need it to reset your password. You can confirm it later in Settings.</p>
      </div>
      <div>
        <label htmlFor="sphone" className={labelCls}>Phone number (your login)</label>
        <input id="sphone" type="tel" inputMode="tel" autoComplete="username" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" required />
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
      <button type="submit" disabled={busy || !shopName || location.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim()) || !ownerName || !phone || !strong || !accepted} className={`${btnCls('primary')} w-full`}>
        {busy ? 'Creating your account…' : 'Start my 14-day free trial'}
      </button>
    </form>
  );
}
