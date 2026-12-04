'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtDateTime, fmtKes } from '@/lib/format';
import type { PendingRequest } from '@/lib/types';

export default function PendingPayments({ rows }: { rows: PendingRequest[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, what: 'confirm' | 'reject') {
    if (what === 'reject' && !confirm('Reject this payment?')) return;
    setBusy(id);
    setError(null);
    try {
      await call('POST', `subscription/requests/${id}/${what}`, {});
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {error ? <div className="mb-3"><Notice tone="error">{error}</Notice></div> : null}
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title="Nothing waiting" hint="When a shop sends an M-Pesa code, it appears here. Check it against your M-Pesa messages, then confirm." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm">
                <div>
                  <div className="font-medium">{r.businessName}{r.location ? ` · ${r.location}` : ''}</div>
                  <div className="text-xs text-stone-500">{r.period === 'YEARLY' ? 'Yearly' : 'Monthly'} · {r.branches} {r.branches === 1 ? 'branch' : 'branches'} · {r.days} days · {fmtDateTime(r.createdAt)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{fmtKes(r.amount, 0)}</div>
                  <div className="font-mono text-xs">{r.mpesaCode}</div>
                </div>
                <div className="flex gap-2">
                  <button disabled={busy === r.id} className={btnCls('primary', true)} onClick={() => act(r.id, 'confirm')}>Confirm</button>
                  <button disabled={busy === r.id} className={btnCls('secondary', true)} onClick={() => act(r.id, 'reject')}>Reject</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
