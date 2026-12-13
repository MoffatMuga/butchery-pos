'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call, generatePassword } from '@/lib/client';
import type { BranchView } from '@/lib/types';
import Select from '@/components/Select';

export default function AddEmployeeForm({ branches = [], canAdd = true }: { branches?: BranchView[]; canAdd?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [branchId, setBranchId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; phone: string; password: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('POST', 'users', { name, phone, password, ...(branchId ? { branchId } : {}) });
      setCreated({ name, phone, password });
      setName('');
      setPhone('');
      setPassword('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the cashier.');
    } finally {
      setBusy(false);
    }
  }

  if (!canAdd) {
    return (
      <Card className="p-5">
        <h2 className="text-base font-semibold">Add cashiers</h2>
        <p className="mt-1 text-sm text-stone-600">Cashiers are part of a paid plan. On the free trial you sell on your own. Open Subscription, pay, and then you can add them.</p>
        <a href="/subscription" className={`${btnCls('primary')} mt-3 inline-block`}>Go to Subscription</a>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-semibold">Add a cashier</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="ename" className={labelCls}>
            Name
          </label>
          <input id="ename" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        </div>
        <div>
          <label htmlFor="ephone" className={labelCls}>
            Phone (their login)
          </label>
          <input id="ephone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" required />
        </div>
        <div>
          <label htmlFor="epass" className={labelCls}>
            Password
          </label>
          <div className="flex gap-2">
            <input id="epass" className={`${inputCls} font-mono`} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <button type="button" onClick={() => setPassword(generatePassword())} className={`${btnCls('secondary')} shrink-0`}>
              Generate
            </button>
          </div>
        </div>
        {branches.length > 1 ? (
          <div>
            <label htmlFor="ebranch" className={labelCls}>Works at</label>
            <Select id="ebranch" className={inputCls} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">Main branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </div>
        ) : null}
        <p className="text-xs text-stone-500 sm:col-span-3">The password needs at least 8 characters with letters and numbers. Use Generate if you like.</p>
        <div className="sm:col-span-3">
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            {busy ? 'Adding…' : 'Add cashier'}
          </button>
        </div>
      </form>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      {created ? (
        <div className="mt-4">
          <Notice tone="success">
            <div className="font-semibold">{created.name} can now sign in on the mobile app.</div>
            <div className="mt-2 rounded-lg bg-surface/70 px-3 py-2 font-mono text-sm">
              Phone: {created.phone}
              <br />
              Password: {created.password}
            </div>
            <div className="mt-1 text-xs">The password is not shown again.</div>
          </Notice>
        </div>
      ) : null}
    </Card>
  );
}
