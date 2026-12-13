'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call } from '@/lib/client';
import Select from '@/components/Select';
import { inputCls } from '@/components/ui';

/** Move a cashier to another branch. A cashier whose branch was removed cannot sign in until this is done. */
export default function BranchMove({ userId, current, branches }: { userId: string; current: string | null | undefined; branches: { id: string; name: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const removed = !!current && !branches.some((b) => b.id === current);

  async function move(id: string) {
    setBusy(true);
    setError(null);
    try {
      await call('PATCH', `users/${userId}`, { branchId: id });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not move them.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Select
        aria-label="Branch"
        disabled={busy}
        value={removed ? '' : (current ?? '')}
        onChange={(e) => e.target.value && move(e.target.value)}
        className={`${inputCls} !py-1.5 !text-sm`}
      >
        {removed || !current ? <option value="">{removed ? 'Branch removed, pick one' : 'Main branch'}</option> : null}
        {branches.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </Select>
      {removed ? <div className="mt-1 text-xs text-amber-700">Cannot sign in until moved</div> : null}
      {error ? <div className="mt-1 text-xs text-red-700">{error}</div> : null}
    </div>
  );
}
