'use client';

import { useState } from 'react';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';

export default function ChangePasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    if (next !== confirm) {
      setBusy(false);
      setError('The two new passwords do not match.');
      return;
    }
    try {
      await call('POST', 'auth/change-password', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-3xl p-5">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="curpw" className={labelCls}>Current password</label>
          <input id="curpw" type="password" autoComplete="current-password" className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="newpw" className={labelCls}>New password</label>
          <input id="newpw" type="password" autoComplete="new-password" className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={72} />
        </div>
        <div>
          <label htmlFor="newpw2" className={labelCls}>Confirm new password</label>
          <input id="newpw2" type="password" autoComplete="new-password" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} required maxLength={72} />
        </div>
        <button type="submit" disabled={busy || !current || next.length < 8 || next !== confirm} className={btnCls('primary')}>
          {busy ? 'Saving…' : 'Change'}
        </button>
      </form>
      <p className="mt-2 text-xs text-stone-500">At least 8 characters, with letters and numbers.</p>
      {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
      {done ? <div className="mt-3"><Notice tone="success">Password changed.</Notice></div> : null}
    </Card>
  );
}
