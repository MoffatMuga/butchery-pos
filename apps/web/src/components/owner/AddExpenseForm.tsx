'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call, selectedBranch } from '@/lib/client';
import { EXPENSE_LABEL, type ExpenseCategory, type Product } from '@/lib/types';
import Select from '@/components/Select';

export default function AddExpenseForm({ products, tracksStock = true }: { products: Product[]; tracksStock?: boolean }) {
  const router = useRouter();
  const [category, setCategory] = useState<ExpenseCategory>(tracksStock ? 'STOCK_PURCHASE' : 'TRANSPORT');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [productId, setProductId] = useState('');
  const [kg, setKg] = useState('');
  const [fromCash, setFromCash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const purchase = tracksStock && category === 'STOCK_PURCHASE';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('POST', 'expenses', {
        id: crypto.randomUUID(),
        category,
        amount: Number(amount),
        paidFromCash: fromCash,
        ...(selectedBranch() ? { branchId: selectedBranch() } : {}),
        ...(description.trim() ? { description } : {}),
        ...(purchase && productId && kg ? { productId, kg: Number(kg) } : {}),
      });
      setAmount('');
      setDescription('');
      setKg('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the expense.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-base font-semibold">Record an expense</h2>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="xcat" className={labelCls}>What for</label>
          <Select id="xcat" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {(Object.keys(EXPENSE_LABEL) as ExpenseCategory[]).filter((c) => tracksStock || c !== 'STOCK_PURCHASE').map((c) => (
              <option key={c} value={c}>{EXPENSE_LABEL[c]}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="xamt" className={labelCls}>Amount (KES)</label>
          <input id="xamt" inputMode="decimal" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </div>
        {purchase ? (
          <>
            <div>
              <label htmlFor="xprod" className={labelCls}>Product bought (optional)</label>
              <Select id="xprod" className={inputCls} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Not tracked in stock</option>
                {products.filter((p) => p.active).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="xkg" className={labelCls}>Kg received</label>
              <input id="xkg" inputMode="decimal" className={inputCls} value={kg} onChange={(e) => setKg(e.target.value)} disabled={!productId} required={!!productId} placeholder={productId ? 'e.g. 48.5' : ''} />
            </div>
          </>
        ) : null}
        <div className="sm:col-span-2">
          <label htmlFor="xdesc" className={labelCls}>Note (optional)</label>
          <input id="xdesc" className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-1 lg:self-end lg:pb-2.5">
          <input type="checkbox" checked={fromCash} onChange={(e) => setFromCash(e.target.checked)} />
          Paid from the till
        </label>
        <div className="sm:col-span-2 lg:col-span-1 lg:self-end">
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            {busy ? 'Saving…' : 'Add expense'}
          </button>
        </div>
      </form>
      <p className="mt-3 text-xs text-stone-500">{tracksStock ? 'Choosing a product adds the kg to your stock as well. ' : ''}Tick “paid from the till” only when the money came out of the cash drawer; the daily cash count allows for it.</p>
      {error ? <div className="mt-4"><Notice tone="error">{error}</Notice></div> : null}
    </Card>
  );
}
