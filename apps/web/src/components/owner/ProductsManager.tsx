'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, EmptyState, inputCls, labelCls, Notice, Pill, tdCls, thCls } from '@/components/ui';
import { call } from '@/lib/client';
import { fmtMoney } from '@/lib/format';
import { gasName, normalizeSize } from '@/lib/gas';
import type { Product } from '@/lib/types';

export default function ProductsManager({ products: all, unit = 'kg', branchId = '' }: { products: Product[]; unit?: 'kg' | 'cylinder'; branchId?: string }) {
  const products = all;
  const needPrice = products.filter((p) => p.priceSet === false).length;
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [brand, setBrand] = useState('');
  const [p6, setP6] = useState('');
  const [p13, setP13] = useState('');
  const [otherSize, setOtherSize] = useState('');
  const [otherPrice, setOtherPrice] = useState('');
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

  async function addGas(e: React.FormEvent) {
    e.preventDefault();
    const rows = [
      { size: '6kg', price: p6 },
      { size: '13kg', price: p13 },
      { size: normalizeSize(otherSize), price: otherPrice },
    ].filter((x) => x.size && Number(x.price) > 0);
    if (rows.length === 0) {
      setError('Type the price of at least one size.');
      return;
    }
    const ok = await run(async () => {
      for (const x of rows) await call('POST', 'products', { name: gasName(brand, x.size), pricePerKg: Number(x.price) });
    });
    if (ok) {
      setBrand('');
      setP6('');
      setP13('');
      setOtherSize('');
      setOtherPrice('');
    }
  }

  async function savePrice(id: string) {
    const ok = await run(() => (branchId ? call('PUT', `products/${id}/branch-price`, { branchId, pricePerKg: Number(editPrice) }) : call('PATCH', `products/${id}`, { pricePerKg: Number(editPrice) })));
    if (ok) setEditingId(null);
  }

  return (
    <div className="space-y-4">
      {unit === 'cylinder' ? (
        <Card className="p-5">
          <h2 className="mb-1 text-base font-semibold">Add a gas type</h2>
          <p className="mb-4 text-sm text-stone-600">Type the brand, then the price of each cylinder size you sell. To add a size later, use the same brand name.</p>
          <form onSubmit={addGas} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
            <div className="lg:col-span-2">
              <label htmlFor="gbrand" className={labelCls}>Gas type</label>
              <input id="gbrand" className={inputCls} value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Total, Afrigas, K-Gas" required maxLength={25} />
            </div>
            <div>
              <label htmlFor="g6" className={labelCls}>6kg price</label>
              <input id="g6" type="number" step="0.01" min="0" className={inputCls} value={p6} onChange={(e) => setP6(e.target.value)} />
            </div>
            <div>
              <label htmlFor="g13" className={labelCls}>13kg price</label>
              <input id="g13" type="number" step="0.01" min="0" className={inputCls} value={p13} onChange={(e) => setP13(e.target.value)} />
            </div>
            <div>
              <label htmlFor="gos" className={labelCls}>Other size (kg)</label>
              <input id="gos" className={inputCls} value={otherSize} onChange={(e) => setOtherSize(e.target.value)} placeholder="e.g. 3 or 22.5" />
            </div>
            <div>
              <label htmlFor="gop" className={labelCls}>Its price</label>
              <input id="gop" type="number" step="0.01" min="0" className={inputCls} value={otherPrice} onChange={(e) => setOtherPrice(e.target.value)} />
            </div>
            <div className="sm:col-span-2 lg:col-span-6">
              <button type="submit" disabled={busy} className={btnCls('primary')}>Add gas type</button>
            </div>
          </form>
        </Card>
      ) : (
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
              Price per {unit} (KES)
            </label>
            <input id="pprice" type="number" inputMode="decimal" step="0.01" min="0.01" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            Add product
          </button>
        </form>
      </Card>
      )}

      {needPrice > 0 ? (
        <Notice tone="warn">
          {needPrice} starter {needPrice === 1 ? 'item needs' : 'items need'} a price before cashiers can sell {needPrice === 1 ? 'it' : 'them'}. Tap “Set price” on each one you sell, and hide the rest.
        </Notice>
      ) : null}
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
                  <th className={`${thCls} text-right`}>Price per {unit}</th>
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
                        p.priceSet === false ? <span className="text-amber-700">Not set</span> : <>KES {fmtMoney(p.pricePerKg)}{p.branchPrice ? <span className="block text-[11px] font-normal text-stone-500">branch price · normal {fmtMoney(p.defaultPrice ?? p.pricePerKg)}</span> : null}</>
                      )}
                    </td>
                    <td className={tdCls}>{p.active ? <Pill tone="green">Yes</Pill> : p.priceSet === false ? <Pill tone="amber">Needs a price</Pill> : <Pill>Hidden</Pill>}</td>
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
                                setEditPrice(p.priceSet === false ? '' : String(p.pricePerKg));
                              }}
                              className={btnCls('secondary', true)}
                            >
                              {p.priceSet === false ? 'Set price' : 'Change price'}
                            </button>
                            {p.priceSet === false ? null : (
                              <button
                                onClick={() => run(() => call('PATCH', `products/${p.id}`, { active: !p.active }))}
                                disabled={busy}
                                className={btnCls(p.active ? 'danger' : 'primary', true)}
                              >
                                {p.active ? 'Hide' : 'Show'}
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete ${p.name}? It will be removed from your items and from stock. Past sales and receipts are not changed.`)) void run(() => call('DELETE', `products/${p.id}`));
                              }}
                              disabled={busy}
                              className={btnCls('danger', true)}
                            >
                              Delete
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
        Cashiers can only sell what is on this list, at the price you set here. To sell something new, add it first. A price change applies to new sales only. Receipts already printed keep the price they were sold at. Hidden products stay in your records but disappear from cashiers' phones.
      </p>
    </div>
  );
}
