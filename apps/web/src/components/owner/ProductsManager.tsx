'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, inputCls, labelCls, Notice, Pill, tdCls, thCls } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtMoney } from '@/lib/format';
import type { Product } from '@/lib/types';

export default function ProductsManager({ products }: { products: Product[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      router.refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() => call('POST', 'products', { name, pricePerKg: Number(price) }));
    if (ok) {
      setName('');
      setPrice('');
    }
  }

  async function savePrice(id: string) {
    const ok = await run(() => call('PATCH', `products/${id}`, { pricePerKg: Number(editPrice) }));
    if (ok) setEditingId(null);
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Add a product</h2>
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <div>
            <label htmlFor="pname" className={labelCls}>
              Name
            </label>
            <input id="pname" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Goat meat, Omena, Maize" required minLength={2} />
          </div>
          <div>
            <label htmlFor="pprice" className={labelCls}>
              Price per kg (KES)
            </label>
            <input id="pprice" type="number" inputMode="decimal" step="0.01" min="0.01" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            Add product
          </button>
        </form>
      </Card>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <Card className="overflow-hidden">
        {products.length === 0 ? (
          <EmptyState title="No products yet" hint="Add your first product above. Cashiers' phones pick it up when they sync." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-200 bg-stone-50">
                <tr>
                  <th className={thCls}>Product</th>
                  <th className={`${thCls} text-right`}>Price per kg</th>
                  <th className={thCls}>On sale</th>
                  <th className={`${thCls} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((p) => (
                  <tr key={p.id} className={p.active ? '' : 'bg-stone-50 text-stone-500'}>
                    <td className={`${tdCls} font-medium`}>{p.name}</td>
                    <td className={`${tdCls} text-right`}>
                      {editingId === p.id ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          autoFocus
                          className={`${inputCls} ml-auto w-32 text-right`}
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          aria-label={`New price for ${p.name}`}
                        />
                      ) : (
                        `KES ${fmtMoney(p.pricePerKg)}`
                      )}
                    </td>
                    <td className={tdCls}>{p.active ? <Pill tone="green">Yes</Pill> : <Pill>Hidden</Pill>}</td>
                    <td className={`${tdCls} text-right`}>
                      <div className="flex justify-end gap-2">
                        {editingId === p.id ? (
                          <>
                            <button onClick={() => savePrice(p.id)} disabled={busy || !editPrice} className={btnCls('primary', true)}>
                              Save
                            </button>
                            <button onClick={() => setEditingId(null)} className={btnCls('secondary', true)}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                setEditingId(p.id);
                                setEditPrice(String(p.pricePerKg));
                              }}
                              className={btnCls('secondary', true)}
                            >
                              Change price
                            </button>
                            <button
                              onClick={() => run(() => call('PATCH', `products/${p.id}`, { active: !p.active }))}
                              disabled={busy}
                              className={btnCls(p.active ? 'danger' : 'primary', true)}
                            >
                              {p.active ? 'Hide' : 'Show'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="text-xs text-stone-500">
        A price change applies to new sales only. Receipts already printed keep the price they were sold at. Hidden products stay in your records but disappear from cashiers' phones.
      </p>
    </div>
  );
}
