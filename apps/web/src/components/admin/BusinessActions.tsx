'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, inputCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import type { BusinessStatus } from '@/lib/types';
import Select from '@/components/Select';

export default function BusinessActions({ id, name, status }: { id: string; name: string; status: BusinessStatus }) {
  const [extending, setExtending] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payDays, setPayDays] = useState('30');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('MPESA');
  const [payRef, setPayRef] = useState('');
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function patch(body: { name?: string; status?: BusinessStatus }) {
    setBusy(true);
    setError(null);
    try {
      await call('PATCH', `businesses/${id}`, body);
      setRenaming(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  async function recordPayment(e: React.FormEvent) {
    e.preventDefault();
    setExtending(true);
    setError(null);
    try {
      await call('POST', `businesses/${id}/extend`, {
        days: Number(payDays),
        amount: Number(payAmount || 0),
        ...(payMethod ? { method: payMethod } : {}),
        ...(payRef.trim() ? { reference: payRef.trim() } : {}),
      });
      setPaying(false);
      setPayAmount('');
      setPayRef('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the payment.');
    } finally {
      setExtending(false);
    }
  }

  function toggleStatus() {
    const suspending = status === 'ACTIVE';
    const ok = window.confirm(
      suspending
        ? `Suspend ${name}? Nobody in this business (owner or cashiers) will be able to sign in or sync until you reactivate it.`
        : `Reactivate ${name}?`,
    );
    if (ok) patch({ status: suspending ? 'SUSPENDED' : 'ACTIVE' });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <button onClick={() => setPaying((v) => !v)} className={btnCls('primary')}>
          Record payment
        </button>
        <button onClick={() => setRenaming((v) => !v)} className={btnCls('secondary')}>
          Rename
        </button>
        <button onClick={toggleStatus} disabled={busy} className={btnCls(status === 'ACTIVE' ? 'danger' : 'primary')}>
          {status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
        </button>
      </div>
      {paying ? (
        <form onSubmit={recordPayment} className="grid w-full max-w-md gap-3 rounded-2xl border border-stone-200 bg-surface p-4 text-left shadow-sm">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-stone-600">
              Period
              <Select className={`${inputCls} mt-1.5`} value={payDays} onChange={(e) => setPayDays(e.target.value)}>
                <option value="30">1 month (30 days)</option>
                <option value="90">3 months (90 days)</option>
                <option value="180">6 months (180 days)</option>
                <option value="365">1 year (365 days)</option>
              </Select>
            </label>
            <label className="text-xs font-medium text-stone-600">
              Amount received (KES)
              <input className={`${inputCls} mt-1.5`} type="number" inputMode="decimal" min={0} step="1" placeholder="0 = free days" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
            </label>
            <label className="text-xs font-medium text-stone-600">
              Paid by
              <Select className={`${inputCls} mt-1.5`} value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="MPESA">M-Pesa</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
                <option value="OTHER">Other</option>
              </Select>
            </label>
            <label className="text-xs font-medium text-stone-600">
              Reference (optional)
              <input className={`${inputCls} mt-1.5`} maxLength={40} placeholder="M-Pesa code" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPaying(false)} className={btnCls('secondary')}>
              Cancel
            </button>
            <button type="submit" disabled={extending} className={btnCls('primary')}>
              {extending ? 'Saving…' : `Add ${payDays} days`}
            </button>
          </div>
          <p className="text-xs text-stone-500">The days are added on top of what the shop has left. The amount goes into your subscription revenue.</p>
        </form>
      ) : null}
      {renaming ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            patch({ name: newName });
          }}
          className="flex w-full max-w-sm gap-2"
        >
          <input className={inputCls} value={newName} onChange={(e) => setNewName(e.target.value)} minLength={2} required aria-label="New business name" />
          <button type="submit" disabled={busy || newName.trim() === name} className={btnCls('primary')}>
            Save
          </button>
        </form>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}
