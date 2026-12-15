'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, Printer, X } from 'lucide-react';
import { btnCls, Card, inputCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import { splitGas } from '@/lib/gas';
import { addLine, amountCents, cartTotal, centsToKes, gramsForAmount, gramsToKg, lineTotal, newReceiptNo, parseCents, parseGrams, qtyText, type CartLine } from '@/lib/sell';
import Select from '@/components/Select';
import PrinterBar from '@/components/owner/PrinterBar';
import { printerName, printThermal } from '@/lib/thermal';

export interface SellProduct {
  id: string;
  name: string;
  priceCents: number;
  remainingG: number;
}
interface Cust {
  id: string;
  name: string;
  phone: string | null;
}
interface Shop {
  name: string;
  phone: string | null;
  address: string | null;
  footer: string | null;
}
type Pay = 'CASH' | 'MPESA_MANUAL' | 'CREDIT';
const PAY_LABEL: Record<Pay, string> = { CASH: 'Cash', MPESA_MANUAL: 'M-Pesa code', CREDIT: 'On credit' };

interface Done {
  receiptNo: string;
  at: Date;
  pay: Pay;
  ref: string;
  customer: string | null;
  lines: CartLine[];
  totalCents: number;
  givenCents: number | null;
}

const W = 32;
const ctr = (t: string) => ' '.repeat(Math.max(0, Math.floor((W - t.length) / 2))) + t.slice(0, W);
const lr = (a: string, b: string) => (a.length + b.length + 1 > W ? a.slice(0, Math.max(1, W - b.length - 1)) + ' ' + b : a + ' '.repeat(W - a.length - b.length) + b);

function receiptText(d: Done, shop: Shop, cashier: string, byCount: boolean): string {
  const out: string[] = [ctr(shop.name.toUpperCase())];
  if (shop.phone) out.push(ctr(shop.phone));
  if (shop.address) out.push(ctr(shop.address));
  out.push('-'.repeat(W), `Receipt: ${d.receiptNo}`, `Date: ${d.at.toLocaleString('en-GB', { timeZone: 'Africa/Nairobi', hour12: false, dateStyle: 'medium', timeStyle: 'short' })}`, `Served by: ${cashier}`, '-'.repeat(W));
  for (const l of d.lines) {
    out.push(l.productName.slice(0, W));
    out.push(lr(`  ${qtyText(l.grams, byCount)}${byCount ? '' : 'kg'} x ${centsToKes(l.pricePerKgCents)}`, centsToKes(lineTotal(l))));
  }
  out.push('-'.repeat(W), lr('TOTAL', `KES ${centsToKes(d.totalCents)}`), `Paid: ${PAY_LABEL[d.pay]}${d.ref ? ' ' + d.ref : ''}`);
  if (d.customer) out.push(`Customer: ${d.customer}`);
  if (d.givenCents !== null) out.push(lr('Cash given', centsToKes(d.givenCents)), lr('Change', centsToKes(d.givenCents - d.totalCents)));
  out.push('-'.repeat(W), ctr(shop.footer?.trim() || 'Thank you, karibu tena!'));
  return out.join('\n');
}

function printText(text: string) {
  const w = window.open('', '_blank', 'width=380,height=640');
  if (!w) return false;
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  w.document.write(`<!doctype html><title>Receipt</title><style>@page{margin:4mm}body{margin:0}pre{font:13px/1.35 ui-monospace,Menlo,Consolas,monospace;margin:0;white-space:pre}</style><pre>${esc}</pre>`);
  w.document.close();
  w.focus();
  setTimeout(() => {
    w.print();
  }, 200);
  return true;
}

export default function SellScreen({
  products,
  customers,
  shop,
  cashier,
  branchId,
  tracksStock,
  weighOnly,
  byCount,
  expired,
}: {
  products: SellProduct[];
  customers: Cust[];
  shop: Shop;
  cashier: string;
  branchId: string;
  tracksStock: boolean;
  weighOnly: boolean;
  byCount: boolean;
  expired: boolean;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brandSel, setBrandSel] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [mode, setMode] = useState<'WEIGH' | 'AMOUNT'>('WEIGH');
  const [kgText, setKgText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [qty, setQty] = useState(1);
  const [pay, setPay] = useState<Pay>('CASH');
  const [cashText, setCashText] = useState('');
  const [ref, setRef] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  // a sale that failed to reach the server keeps its id, so trying again can never record it twice
  const [attempt, setAttempt] = useState<{ id: string; receiptNo: string } | null>(null);

  const entry = weighOnly ? 'WEIGH' : mode;
  const selected = products.find((p) => p.id === selectedId) ?? null;
  const inCart = (id: string) => cart.filter((l) => l.productId === id).reduce((s, l) => s + l.grams, 0);
  const availG = selected ? Math.max(0, selected.remainingG - inCart(selected.id)) : 0;
  const over = (g: number) => tracksStock && !!selected && g > availG;
  const soldOut = (p: SellProduct) => tracksStock && p.remainingG - inCart(p.id) <= 0;
  const stockNote = (p: SellProduct) => (!tracksStock ? '' : soldOut(p) ? ' · out of stock' : ` · ${qtyText(Math.max(0, p.remainingG - inCart(p.id)), byCount)} ${byCount ? 'in stock' : 'kg left'}`);

  const brands = useMemo(() => Array.from(new Set(products.map((p) => splitGas(p.name).brand))), [products]);
  const sizes = products.filter((p) => splitGas(p.name).brand === brandSel);

  const typedG = parseGrams(kgText) ?? 0;
  const pendingG = byCount ? qty * 1000 : typedG;
  const typedAmount = parseCents(amountText) ?? 0;
  const amountG = selected ? gramsForAmount(typedAmount, selected.priceCents) : 0;
  const total = cartTotal(cart);
  const given = cashText.trim() === '' ? null : parseCents(cashText);
  const short = pay === 'CASH' && given !== null && given < total;
  const customer = customers.find((c) => c.id === customerId) ?? null;

  function add(line: CartLine) {
    setCart((c) => addLine(c, line));
    setAttempt(null);
    setKgText('');
    setAmountText('');
    setQty(1);
    setError(null);
  }
  function addWeighed() {
    if (selected && pendingG > 0 && !over(pendingG)) add({ productId: selected.id, productName: selected.name, grams: pendingG, pricePerKgCents: selected.priceCents });
  }
  function addAmount() {
    if (selected && typedAmount > 0 && amountG > 0 && !over(amountG)) add({ productId: selected.id, productName: selected.name, grams: amountG, pricePerKgCents: selected.priceCents, fixedAmountCents: typedAmount });
  }

  async function complete() {
    if (busy || cart.length === 0) return;
    if (expired) return setError('Selling is switched off until the plan is renewed. See Subscription.');
    if (short) return setError('The cash given is less than the total. Fix it, or clear it if you did not count it.');
    if (pay === 'CREDIT' && !customer) return setError('Choose who is taking this on credit.');
    setBusy(true);
    setError(null);
    const a = attempt ?? { id: crypto.randomUUID(), receiptNo: newReceiptNo() };
    setAttempt(a);
    const at = new Date();
    try {
      await call('POST', 'sales', {
        id: a.id,
        receiptNo: a.receiptNo,
        paymentMethod: pay,
        ...(pay === 'MPESA_MANUAL' && ref.trim() ? { paymentRef: ref.trim() } : {}),
        ...(pay === 'CREDIT' && customer ? { customerId: customer.id } : {}),
        ...(pay === 'CASH' && given !== null && given >= total ? { cashGiven: given / 100 } : {}),
        ...(branchId ? { branchId } : {}),
        createdAt: at.toISOString(),
        items: cart.map((l) => ({ productId: l.productId, weightKg: l.grams / 1000, pricePerKg: l.pricePerKgCents / 100, amount: lineTotal(l) / 100 })),
      });
      setDone({ receiptNo: a.receiptNo, at, pay, ref: pay === 'MPESA_MANUAL' ? ref.trim() : '', customer: pay === 'CREDIT' ? (customer?.name ?? null) : null, lines: cart, totalCents: total, givenCents: pay === 'CASH' && given !== null && given >= total ? given : null });
      setCart([]);
      setCashText('');
      setRef('');
      setPay('CASH');
      setCustomerId('');
      setSelectedId(null);
      setAttempt(null);
      router.refresh(); // so the stock left on the item buttons is up to date
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the sale.');
    } finally {
      setBusy(false);
    }
  }

  async function printReceipt(text: string) {
    setError(null);
    if (printerName()) {
      try {
        await printThermal(text);
        return;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not print.');
        return;
      }
    }
    if (!printText(text)) setError('Your browser blocked the print window. Allow pop-ups for this site.');
  }

  const chip = (on: boolean, off = false) => `rounded-xl border px-3.5 py-2.5 text-left transition-colors ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-surface text-ink hover:bg-stone-50'} ${off && !on ? 'opacity-50' : ''}`;
  const sub = (on: boolean) => `block text-xs ${on ? 'text-brand-100' : 'text-stone-500'}`;
  const step = 'text-sm font-semibold text-stone-600 mb-2';

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5">
        <PrinterBar shopName={shop.name} />
        <section>
          <div className={step}>{byCount ? '1. Gas type' : '1. Choose item'}</div>
          {products.length === 0 ? (
            <Card className="p-6 text-center text-sm text-stone-500">No products yet. Add items and prices under Products first.</Card>
          ) : byCount ? (
            <>
              <div className="flex flex-wrap gap-2">
                {brands.map((b) => (
                  <button key={b} type="button" className={chip(b === brandSel)} onClick={() => { setBrandSel(b); const l = products.filter((p) => splitGas(p.name).brand === b); setSelectedId(l.length === 1 ? l[0].id : null); }}>
                    <span className="text-base font-semibold">{b}</span>
                  </button>
                ))}
              </div>
              {brandSel ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {sizes.map((p) => (
                    <button key={p.id} type="button" className={`${chip(p.id === selectedId, soldOut(p))} min-w-24 text-center`} onClick={() => setSelectedId(p.id)}>
                      <span className="block text-lg font-bold">{splitGas(p.name).size || 'Cylinder'}</span>
                      <span className={sub(p.id === selectedId)}>KES {centsToKes(p.priceCents)}{stockNote(p)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-stone-400">Choose the gas type, then the size</p>
              )}
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              {products.map((p) => (
                <button key={p.id} type="button" className={chip(p.id === selectedId, soldOut(p))} onClick={() => setSelectedId(p.id)}>
                  <span className="block text-base font-semibold">{p.name}</span>
                  <span className={sub(p.id === selectedId)}>{centsToKes(p.priceCents)}/kg{stockNote(p)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold text-stone-600">{byCount ? '2. How many' : entry === 'WEIGH' ? '2. Weight' : '2. Amount'}</div>
            {byCount || weighOnly ? null : (
              <div className="flex rounded-full bg-stone-200 p-0.5">
                {([['WEIGH', 'By weight'], ['AMOUNT', 'By amount']] as const).map(([m, label]) => (
                  <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-full px-3 py-1 text-xs font-medium ${mode === m ? 'bg-surface text-ink' : 'text-stone-500'}`}>{label}</button>
                ))}
              </div>
            )}
          </div>
          <Card className="p-5">
            {byCount ? (
              <div className="text-center">
                <div className="my-2 flex items-center justify-center gap-6">
                  <button type="button" aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200"><Minus /></button>
                  <div className="min-w-24">
                    <div className="text-6xl font-bold">{qty}</div>
                    <div className="text-sm text-stone-500">{qty === 1 ? 'cylinder' : 'cylinders'}</div>
                  </div>
                  <button type="button" aria-label="More" onClick={() => setQty((q) => q + 1)} className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-[#065F46]"><Plus /></button>
                </div>
                {selected ? (
                  <div className="mb-3">
                    <div className="text-sm text-stone-500">{centsToKes(selected.priceCents)} each</div>
                    <div className="text-2xl font-bold text-brand-700">KES {centsToKes(amountCents(pendingG, selected.priceCents))}</div>
                    {over(pendingG) ? <div className="mt-1 text-xs text-red-700">{availG > 0 ? `Only ${qtyText(availG, true)} left in stock.` : 'Out of stock'}</div> : null}
                  </div>
                ) : (
                  <p className="mb-3 text-sm text-stone-400">Choose an item first</p>
                )}
                <button type="button" className={`${btnCls()} w-full`} disabled={!selected || over(pendingG)} onClick={addWeighed}>{selected ? `Add ${qty} to cart` : 'Add to cart'}</button>
              </div>
            ) : entry === 'AMOUNT' ? (
              <div className="text-center">
                <p className="mb-2 text-xs text-stone-500">The customer says how much money; the weight is worked out for you.</p>
                <input inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} placeholder="Amount in KES, e.g. 500" className={`${inputCls} text-center text-2xl font-semibold`} aria-label="Amount in KES" />
                {selected && typedAmount > 0 ? (
                  <div className="mt-3">
                    <div className="text-sm text-stone-500">KES {centsToKes(typedAmount)} at {centsToKes(selected.priceCents)} per kg buys</div>
                    <div className="text-5xl font-bold text-brand-700">{gramsToKg(amountG)} <span className="text-xl font-medium text-stone-500">kg</span></div>
                    {over(amountG) ? <div className="mt-1 text-xs text-red-700">{availG > 0 ? `Only ${gramsToKg(availG)} kg left in stock.` : 'Out of stock'}</div> : null}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-stone-400">{selected ? 'Type the amount' : 'Choose an item first'}</p>
                )}
                <button type="button" className={`${btnCls()} mt-4 w-full`} disabled={!selected || typedAmount <= 0 || amountG <= 0 || over(amountG)} onClick={addAmount}>
                  {selected && typedAmount > 0 && amountG > 0 ? `Add KES ${centsToKes(typedAmount)} (${gramsToKg(amountG)} kg) to cart` : 'Add to cart'}
                </button>
              </div>
            ) : (
              <div className="text-center">
                <p className="mb-2 text-xs text-stone-500">Read the weight off your scale and type it here.</p>
                <div className="flex items-baseline justify-center gap-2">
                  <input inputMode="decimal" value={kgText} onChange={(e) => setKgText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addWeighed()} placeholder="0.000" className={`${inputCls} max-w-56 text-center text-4xl font-bold`} aria-label="Weight in kg" />
                  <span className="text-2xl font-medium text-stone-500">kg</span>
                </div>
                {selected && typedG > 0 ? (
                  <div className="mt-3">
                    <div className="text-sm text-stone-500">{centsToKes(selected.priceCents)} per kg</div>
                    <div className="text-2xl font-bold text-brand-700">KES {centsToKes(amountCents(typedG, selected.priceCents))}</div>
                    {over(typedG) ? <div className="mt-1 text-xs text-red-700">{availG > 0 ? `Only ${gramsToKg(availG)} kg left in stock.` : 'Out of stock'}</div> : null}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-stone-400">{selected ? 'Type the weight in kg, e.g. 1.25' : 'Choose an item first'}</p>
                )}
                <button type="button" className={`${btnCls()} mt-4 w-full`} disabled={!selected || typedG <= 0 || over(typedG)} onClick={addWeighed}>
                  {selected && typedG > 0 ? `Add ${gramsToKg(typedG)} kg to cart` : 'Add to cart'}
                </button>
              </div>
            )}
          </Card>
        </section>
      </div>

      <section>
        <div className={step}>3. Cart &amp; payment</div>
        <Card className="p-5 lg:sticky lg:top-4">
          {cart.length === 0 ? (
            <p className="py-2 text-center text-sm text-stone-400">Nothing in the cart yet</p>
          ) : (
            <ul className="space-y-3">
              {cart.map((l, i) => (
                <li key={`${l.productId}-${l.pricePerKgCents}-${i}`} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{l.productName}</div>
                    <div className="text-xs text-stone-500">{qtyText(l.grams, byCount)} {byCount ? (l.grams === 1000 ? 'cylinder' : 'cylinders') : 'kg'} × {centsToKes(l.pricePerKgCents)}</div>
                  </div>
                  <div className="text-sm font-semibold">{centsToKes(lineTotal(l))}</div>
                  <button type="button" aria-label={`Remove ${l.productName}`} onClick={() => { setCart((c) => c.filter((_, j) => j !== i)); setAttempt(null); }} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200"><X size={14} /></button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-stone-200 pt-3">
            <span className="text-sm font-medium text-stone-500">Total</span>
            <span className="text-3xl font-bold">KES {centsToKes(total)}</span>
          </div>

          <div className="mb-2 mt-4 text-xs font-medium text-stone-500">Paid by</div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(PAY_LABEL) as Pay[]).map((p) => (
              <button key={p} type="button" onClick={() => setPay(p)} className={`rounded-xl border py-3 text-sm font-semibold ${pay === p ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-stone-300 bg-surface text-ink hover:bg-stone-50'}`}>{PAY_LABEL[p]}</button>
            ))}
          </div>

          {pay === 'CASH' ? (
            <div className="mt-3">
              <label htmlFor="cash" className="mb-1.5 block text-xs font-medium text-stone-500">Cash received (type what the customer gave)</label>
              <input id="cash" inputMode="decimal" value={cashText} onChange={(e) => setCashText(e.target.value)} placeholder="e.g. 1000" className={`${inputCls} text-xl font-semibold`} />
              {given !== null && total > 0 ? (
                given >= total ? (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-800"><span className="text-sm">Change to give back</span><b className="text-lg">KES {centsToKes(given - total)}</b></div>
                ) : (
                  <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-800">KES {centsToKes(total - given)} short</div>
                )
              ) : null}
            </div>
          ) : null}
          {pay === 'MPESA_MANUAL' ? <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="M-Pesa code (optional), e.g. SJK4H2L9QZ" className={`${inputCls} mt-3`} aria-label="M-Pesa code" /> : null}
          {pay === 'CREDIT' ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
              <label htmlFor="cust" className="mb-1.5 block text-xs text-amber-800">Customer (will owe KES {centsToKes(total)})</label>
              <Select id="cust" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputCls}>
                <option value="">Choose customer…</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
              </Select>
              {customers.length === 0 ? <p className="mt-2 text-xs text-amber-800">No customers yet. Add one under Customers first.</p> : null}
            </div>
          ) : null}

          {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}

          <button type="button" onClick={complete} disabled={busy || cart.length === 0 || short || (pay === 'CREDIT' && !customer)} className={`${btnCls()} mt-4 w-full py-3`}>
            {busy ? 'Saving…' : 'Complete sale'}
          </button>
        </Card>
      </section>

      {done ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Receipt">
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl bg-surface p-5 shadow-xl">
            <div className="mb-3 text-center">
              <div className="text-lg font-bold text-emerald-700">✓ Sale saved</div>
              <div className="text-sm text-stone-500">KES {centsToKes(done.totalCents)}{done.givenCents !== null ? ` · change KES ${centsToKes(done.givenCents - done.totalCents)}` : ''}</div>
            </div>
            <pre className="overflow-x-auto rounded-2xl border border-stone-200 bg-paper p-3 font-mono text-xs leading-snug">{receiptText(done, shop, cashier, byCount)}</pre>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className={btnCls('secondary')} onClick={() => void printReceipt(receiptText(done, shop, cashier, byCount))}><Printer size={16} /> Print</button>
              <button type="button" className={btnCls()} onClick={() => { setError(null); setDone(null); }}>New sale</button>
            </div>
            {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
