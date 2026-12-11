'use client';

import { useState } from 'react';
import PasswordInput from '@/components/PasswordInput';
import { btnCls, Card, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';

export default function DeleteAccountForm() {
  const [password, setPassword] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await call('POST', 'auth/delete-account', { password });
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the account.');
      setOpen(false);
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-3xl border-red-200 p-5">
      <h3 className="font-semibold text-red-800">Delete account</h3>
      <p className="mt-1 text-sm text-stone-600">Permanently deletes your shop, all branches, sales, products, customers and every cashier account. This cannot be undone.</p>
      <div className="mt-3 max-w-sm">
        <label htmlFor="delpw" className={labelCls}>Your password</label>
        <PasswordInput id="delpw" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={72} />
      </div>
      {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
      <button type="button" disabled={!password || busy} onClick={() => setOpen(true)} className={`${btnCls('danger')} mt-3`}>Delete my account</button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl">
            <h4 className="text-lg font-semibold text-ink">Delete your account?</h4>
            <p className="mt-2 text-sm text-stone-600">All your branches, sales, products, customers and cashier accounts will be permanently deleted. Any paid time left is lost. This cannot be undone.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className={btnCls('secondary')}>Keep my account</button>
              <button type="button" onClick={remove} disabled={busy} className={btnCls('danger')}>{busy ? 'Deleting…' : 'Delete everything'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
