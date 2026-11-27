'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';

export default function AddCustomerForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('POST', 'customers', { id: crypto.randomUUID(), name, ...(phone.trim() ? { phone } : {}) });
      setName('');
      setPhone('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the customer.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-semibold">Add a customer</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="cname" className={labelCls}>
            Name
          </label>
          <input id="cname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="cphone" className={labelCls}>
            Phone (optional)
          </label>
          <input id="cphone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" />
        </div>
        <button type="submit" disabled={busy} className={btnCls('primary')}>
          {busy ? 'Adding…' : 'Add customer'}
        </button>
      </form>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
    </Card>
  );
}
