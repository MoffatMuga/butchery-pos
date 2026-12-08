'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, inputCls, labelCls, Notice, Pill } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtKes } from '@/lib/format';
import type { BranchView } from '@/lib/types';

export default function BranchesManager({ branches, canAdd = true }: { branches: BranchView[]; canAdd?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await run(() => call('POST', 'branches', { name, location: location || undefined }))) {
      setName('');
      setLocation('');
    }
  }

  return (
    <>
      {!canAdd ? (
        <Card className="p-5">
          <h2 className="text-base font-semibold">Add more branches</h2>
          <p className="mt-1 text-sm text-stone-600">Extra branches are part of a paid plan, so they are not available on the free trial. Open Subscription, pay, and then you can add them.</p>
          <a href="/subscription" className={`${btnCls('primary')} mt-3 inline-block`}>Go to Subscription</a>
          {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
        </Card>
      ) : (
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Add a branch</h2>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="bname" className={labelCls}>Branch name</label>
            <input id="bname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} placeholder="e.g. Kendu Bay" />
          </div>
          <div>
            <label htmlFor="bloc" className={labelCls}>Town or area (optional)</label>
            <input id="bloc" className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={busy} className={btnCls('primary')}>{busy ? 'Adding…' : 'Add branch'}</button>
          </div>
        </form>
        <p className="mt-3 text-xs text-stone-500">Extra branches are part of a paid plan. Your price depends on the number of active branches. Items are shared by all branches, but each branch has its own prices, stock, sales and statements. Pick a branch at the top of any page.</p>
        {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
      </Card>
      )}

      <Card className="mt-4 overflow-hidden">
        {branches.length === 0 ? (
          <EmptyState title="No branches yet" />
        ) : (
          <ul className="divide-y divide-stone-100">
            {branches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <div className="font-medium">{b.name}</div>
                  <div className="text-xs text-stone-500">{b.location || 'No location'} · {b.people} {b.people === 1 ? 'person' : 'people'}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{fmtKes(b.sales7d, 0)}</div>
                  <div className="text-xs text-stone-500">{b.count7d} sales, last 7 days</div>
                </div>
                <div className="flex items-center gap-2">
                  {b.active ? <Pill tone="green">Active</Pill> : <Pill tone="gray">Removed</Pill>}
                  <button disabled={busy} className={btnCls('secondary', true)} onClick={() => {
                    if (b.active && !confirm(`Remove ${b.name}? Cashiers at this branch cannot sign in until you move them to another branch. Its sales stay in your reports, and you can bring it back later.`)) return;
                    void run(() => call('PATCH', `branches/${b.id}`, { active: !b.active }));
                  }}>
                    {b.active ? 'Remove branch' : 'Bring back'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
