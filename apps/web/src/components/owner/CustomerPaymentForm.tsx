'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import Select from '@/components/Select';

export default function CustomerPaymentForm({ customerId, owed }: { customerId: string; owed: number }) {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'MPESA_MANUAL'>('CASH');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError('Enter the amount paid.');
      return;
    }
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await call('POST', 'customers/payments', {
        id: crypto.randomUUID(),
        customerId,
        amount: Math.round(n * 100) / 100,
        method,
        ...(ref.trim() ? { ref: ref.trim() } : {}),
      });
      setDone(`Recorded KES ${n.toLocaleString('en-KE')}.`);
      setAmount('');
      setRef('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-semibold">Record a payment</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4 sm:items-end">
        <div>
          <label htmlFor="pamt" className={labelCls}>
            Amount (KES)
          </label>
          <input id="pamt" inputMode="decimal" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={owed > 0 ? String(owed) : ''} required />
        </div>
        <div>
          <label htmlFor="pmethod" className={labelCls}>
            Paid by
          </label>
          <Select id="pmethod" className={inputCls} value={method} onChange={(e) => setMethod(e.target.value as 'CASH' | 'MPESA_MANUAL')}>
            <option value="CASH">Cash</option>
            <option value="MPESA_MANUAL">M-Pesa</option>
          </Select>
        </div>
        <div>
          <label htmlFor="pref" className={labelCls}>
            M-Pesa code (optional)
          </label>
          <input id="pref" className={inputCls} value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} disabled={method === 'CASH'} />
        </div>
        <button type="submit" disabled={busy} className={btnCls('primary')}>
          {busy ? 'Saving…' : 'Record payment'}
        </button>
      </form>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      {done ? <div className="mt-4"><Notice tone="success">{done}</Notice></div> : null}
    </Card>
  );
}
