'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call, generatePassword } from '@/lib/client';

export default function NewBusinessForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; phone: string; password: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await call('POST', 'businesses', { name, owner: { name: ownerName, phone, password } });
      // The password is only ever shown now, so keep it on screen for the admin to pass on
      setCreated({ name, phone, password });
      setName('');
      setOwnerName('');
      setPhone('');
      setPassword('');
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register the business.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 space-y-4">
      {created ? (
        <Notice tone="success">
          <div className="font-semibold">{created.name} is registered.</div>
          <div className="mt-1">
            Give the owner these sign-in details. The password is not shown again.
          </div>
          <div className="mt-2 rounded-lg bg-surface/70 px-3 py-2 font-mono text-sm">
            Phone: {created.phone}
            <br />
            Password: {created.password}
          </div>
          <button onClick={() => setCreated(null)} className="mt-2 text-xs font-medium underline">
            Dismiss
          </button>
        </Notice>
      ) : null}

      {!open ? (
        <button onClick={() => setOpen(true)} className={btnCls('primary')}>
          + Register a business
        </button>
      ) : (
        <Card className="p-5">
          <h2 className="mb-4 text-base font-semibold">Register a business</h2>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="bname" className={labelCls}>
                Business name
              </label>
              <input id="bname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mama Njeri Butchery" required minLength={2} />
            </div>
            <div>
              <label htmlFor="oname" className={labelCls}>
                Owner's name
              </label>
              <input id="oname" className={inputCls} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required minLength={2} />
            </div>
            <div>
              <label htmlFor="ophone" className={labelCls}>
                Owner's phone (their login)
              </label>
              <input id="ophone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" required />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="opass" className={labelCls}>
                Starting password (at least 6 characters)
              </label>
              <div className="flex gap-2">
                <input id="opass" className={`${inputCls} font-mono`} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                <button type="button" onClick={() => setPassword(generatePassword())} className={`${btnCls('secondary')} shrink-0`}>
                  Generate
                </button>
              </div>
            </div>
            {error ? (
              <div className="sm:col-span-2">
                <Notice tone="error">{error}</Notice>
              </div>
            ) : null}
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className={btnCls('primary')}>
                {busy ? 'Registering…' : 'Register business'}
              </button>
              <button type="button" onClick={() => setOpen(false)} className={btnCls('secondary')}>
                Cancel
              </button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
