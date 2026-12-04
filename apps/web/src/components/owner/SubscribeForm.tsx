'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtKes } from '@/lib/format';
import type { SubscriptionOverview } from '@/lib/types';

export default function SubscribeForm({ data }: { data: SubscriptionOverview }) {
  const router = useRouter();
  const [period, setPeriod] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const plan = period === 'MONTHLY' ? data.monthly : data.yearly;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('POST', 'subscription/requests', { period, mpesaCode: code.trim().toUpperCase() });
      setDone(true);
      setCode('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send. Check the code and try again.');
    } finally {
      setBusy(false);
    }
  }

  const opt = (p: 'MONTHLY' | 'YEARLY') => `rounded-xl border p-4 text-left transition-colors ${period === p ? 'border-brand-600 bg-brand-50' : 'border-stone-300 hover:bg-stone-50'}`;

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-base font-semibold">Choose how long</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className={opt('MONTHLY')} onClick={() => setPeriod('MONTHLY')}>
          <div className="font-semibold">Monthly</div>
          <div className="text-xl font-bold">{fmtKes(data.monthly.amount, 0)}</div>
          <div className="text-xs text-stone-500">30 days</div>
        </button>
        <button type="button" className={opt('YEARLY')} onClick={() => setPeriod('YEARLY')}>
          <div className="font-semibold">Yearly</div>
          <div className="text-xl font-bold">{fmtKes(data.yearly.amount, 0)}</div>
          <div className="text-xs text-green-700">Pay 10 months, get 12 (save {fmtKes(data.yearly.saves, 0)})</div>
        </button>
      </div>
      <p className="mt-2 text-xs text-stone-500">1 branch KSh 499, 2 branches KSh 799, 3 branches KSh 999 a month, then KSh 250 for each extra branch. You have {data.branches} active {data.branches === 1 ? 'branch' : 'branches'}.</p>

      <form onSubmit={submit} className="mt-5 space-y-3">
        <p className="text-sm">
          Pay <b>{fmtKes(plan.amount, 0)}</b> by M-Pesa{data.payTo ? <> to <b>{data.payTo}</b></> : ''}, then type the M-Pesa code from the message you receive.
        </p>
        <div className="max-w-sm">
          <label htmlFor="code" className={labelCls}>M-Pesa code</label>
          <input id="code" className={`${inputCls} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} minLength={8} maxLength={12} required placeholder="e.g. SLK4X2ABCD" autoComplete="off" />
        </div>
        <button type="submit" disabled={busy || code.trim().length < 8} className={btnCls('primary')}>{busy ? 'Sending…' : 'I have paid'}</button>
      </form>
      {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
      {done ? <div className="mt-3"><Notice tone="success">Thank you. We got your code and will confirm it shortly. Your plan is extended once it is confirmed.</Notice></div> : null}
    </Card>
  );
}
