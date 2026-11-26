'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, inputCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import type { BusinessStatus } from '@/lib/types';

export default function BusinessActions({ id, name, status }: { id: string; name: string; status: BusinessStatus }) {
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
        <button onClick={() => setRenaming((v) => !v)} className={btnCls('secondary')}>
          Rename
        </button>
        <button onClick={toggleStatus} disabled={busy} className={btnCls(status === 'ACTIVE' ? 'danger' : 'primary')}>
          {status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
        </button>
      </div>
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
