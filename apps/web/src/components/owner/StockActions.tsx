'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call, selectedBranch } from '@/lib/client';
import { fmtQty } from '@/lib/format';
import type { StockRow } from '@/lib/types';
import Select from '@/components/Select';

type Mode = 'movement' | 'count';

const TYPES = [
  { value: 'RESTOCK', label: 'Restock (new stock received)' },
  { value: 'OPENING', label: 'Opening stock (start of the day)' },
  { value: 'WASTAGE', label: 'Wastage (spoiled, damaged, given away)' },
  { value: 'ADJUSTMENT', label: 'Correction (+ adds, − removes)' },
];

export default function StockActions({ stock, byCount = false, needsBranch = false }: { stock: StockRow[]; byCount?: boolean; needsBranch?: boolean }) {
  const fmtKg = (n: number) => fmtQty(n, byCount);
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('movement');
  const [productId, setProductId] = useState(stock[0]?.productId ?? '');
  const [type, setType] = useState('RESTOCK');
  const [kg, setKg] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<React.ReactNode>(null);

  const selected = stock.find((s) => s.productId === productId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      if (mode === 'movement') {
        await call('POST', 'stock/movements', { productId, type, kg: Number(kg), note: note.trim() || undefined, ...(selectedBranch() ? { branchId: selectedBranch() } : {}) });
        setResult(<Notice tone="success">Saved. {selected?.name} stock updated.</Notice>);
      } else {
        const r = await call<{ expectedKg: number; countedKg: number; varianceKg: number; name: string }>('POST', 'stock/count', {
          productId,
          countedKg: Number(kg),
          note: note.trim() || undefined,
          ...(selectedBranch() ? { branchId: selectedBranch() } : {}),
        });
        setResult(
          r.varianceKg === 0 ? (
            <Notice tone="success">
              {r.name}: the count matches. {fmtKg(r.expectedKg)} expected, {fmtKg(r.countedKg)} counted.
            </Notice>
          ) : r.varianceKg < 0 ? (
            <Notice tone="warn">
              {r.name}: {fmtKg(Math.abs(r.varianceKg))} is missing. The system expected {fmtKg(r.expectedKg)} but you counted {fmtKg(r.countedKg)}. It has been recorded as a loss.
            </Notice>
          ) : (
            <Notice tone="info">
              {r.name}: {fmtKg(r.varianceKg)} more than expected. The system expected {fmtKg(r.expectedKg)} but you counted {fmtKg(r.countedKg)}. Stock corrected.
            </Notice>
          ),
        );
      }
      setKg('');
      setNote('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  if (stock.length === 0) {
    return <Notice tone="info">Add a product first, then you can record stock for it.</Notice>;
  }

  if (needsBranch) {
    return <Notice tone="warn">You have more than one branch. Choose the branch in the bar at the top, then record stock for it.</Notice>;
  }

  return (
    <Card className="p-5">
      <div className="mb-4 inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1" role="tablist">
        {(
          [
            ['movement', 'Add or remove stock'],
            ['count', 'Stock take (count what you have)'],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setResult(null);
              setError(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${mode === m ? 'bg-surface shadow-sm' : 'text-stone-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="sprod" className={labelCls}>
            Product
          </label>
          <Select id="sprod" className={inputCls} value={productId} onChange={(e) => setProductId(e.target.value)}>
            {stock.map((s) => (
              <option key={s.productId} value={s.productId}>
                {s.name} ({fmtKg(s.remainingKg)} now)
              </option>
            ))}
          </Select>
        </div>

        {mode === 'movement' ? (
          <div>
            <label htmlFor="stype" className={labelCls}>
              What happened
            </label>
            <Select id="stype" className={inputCls} value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        ) : (
          <div className="self-end text-xs text-stone-500">
            Count or weigh what is physically left, enter the total, and the system records any difference.
          </div>
        )}

        <div>
          <label htmlFor="skg" className={labelCls}>
            {byCount ? (mode === 'count' ? 'Cylinders you counted' : 'Cylinders') : mode === 'count' ? 'Kg you counted' : 'Kg'}
          </label>
          <input
            id="skg"
            type="number"
            inputMode="decimal"
            step="0.001"
            min={mode === 'movement' && type === 'ADJUSTMENT' ? undefined : 0}
            className={inputCls}
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="snote" className={labelCls}>
            Note (optional)
          </label>
          <input id="snote" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Delivery from supplier" />
        </div>

        <div className="sm:col-span-2">
          <button type="submit" disabled={busy || kg === ''} className={btnCls('primary')}>
            {busy ? 'Saving…' : mode === 'count' ? 'Record count' : 'Save'}
          </button>
        </div>
      </form>

      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
      {result ? <div className="mt-4">{result}</div> : null}
    </Card>
  );
}
