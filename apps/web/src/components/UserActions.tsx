'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, inputCls, Notice } from '@/components/ui';
import { call, generatePassword } from '@/lib/client';

/**
 * Reset password / switch off a person. `endpoint` is the API path for that user:
 *   super admin: businesses/<businessId>/users/<userId>      owner: users/<userId>
 */
export default function UserActions({
  endpoint,
  name,
  active,
  canToggle = true,
}: {
  endpoint: string;
  name: string;
  active: boolean;
  canToggle?: boolean;
}) {
  const router = useRouter();
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function patch(body: { password?: string; active?: boolean }) {
    setBusy(true);
    setError(null);
    try {
      await call('PATCH', endpoint, body);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (await patch({ password })) {
      setDone(password);
      setResetting(false);
      setPassword('');
    }
  }

  async function toggleActive() {
    const msg = active
      ? `Switch off ${name}? They will not be able to sign in or sync until you switch them back on.`
      : `Switch ${name} back on?`;
    if (window.confirm(msg) && (await patch({ active: !active }))) router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <button onClick={() => { setResetting((v) => !v); setDone(null); }} className={btnCls('secondary', true)}>
          Reset password
        </button>
        {canToggle ? (
          <button onClick={toggleActive} disabled={busy} className={btnCls(active ? 'danger' : 'primary', true)}>
            {active ? 'Switch off' : 'Switch on'}
          </button>
        ) : null}
      </div>

      {resetting ? (
        <form onSubmit={savePassword} className="flex w-full min-w-64 gap-2">
          <input
            className={`${inputCls} font-mono`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            minLength={6}
            required
            aria-label={`New password for ${name}`}
          />
          <button type="button" onClick={() => setPassword(generatePassword())} className={btnCls('secondary', true)}>
            Generate
          </button>
          <button type="submit" disabled={busy} className={btnCls('primary', true)}>
            Save
          </button>
        </form>
      ) : null}

      {done ? (
        <Notice tone="success">
          New password for {name}: <span className="font-mono font-semibold">{done}</span>
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}
