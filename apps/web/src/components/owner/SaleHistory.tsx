'use client';

import { Printer, X } from 'lucide-react';
import { useState } from 'react';
import PrinterBar from '@/components/owner/PrinterBar';
import { btnCls, Notice, Pill } from '@/components/ui';
import { fmtDateTime, fmtKes, PAYMENT_LABEL } from '@/lib/format';
import { printReceiptText } from '@/lib/printout';
import { saleReceiptText, type ReceiptShop, type SaleForReceipt } from '@/lib/receipt';

/** The day's sales. Tap one to see its receipt and print it again. */
export default function SaleHistory({ sales, shop, byCount, showCashier }: { sales: SaleForReceipt[]; shop: ReceiptShop; byCount: boolean; showCashier: boolean }) {
  const [open, setOpen] = useState<SaleForReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reprint(text: string) {
    setBusy(true);
    setError(null);
    const m = await printReceiptText(text);
    if (m) setError(m);
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <PrinterBar shopName={shop.name} />
      <div className="space-y-2">
        {sales.map((s) => (
          <button key={s.id} type="button" onClick={() => { setError(null); setOpen(s); }} className="flex w-full items-center gap-3 rounded-2xl border border-stone-200 bg-surface px-4 py-3 text-left transition-colors hover:bg-stone-50">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{s.receiptNo}</div>
              <div className="truncate text-xs text-stone-500">
                {fmtDateTime(s.createdAt)}
                {showCashier ? ` · ${s.cashier.name}` : ''} · {PAYMENT_LABEL[s.paymentMethod] ?? s.paymentMethod}
                {s.paymentMethod === 'CREDIT' && s.customer ? ` (${s.customer.name})` : ''}
              </div>
            </div>
            {s.mpesaPaymentId ? <Pill tone="green">M-Pesa confirmed</Pill> : null}
            {s.paymentMethod === 'CREDIT' ? <Pill tone="amber">Credit</Pill> : null}
            <div className="text-sm font-semibold">{fmtKes(s.total)}</div>
            <span aria-hidden className="text-stone-400">›</span>
          </button>
        ))}
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Receipt">
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl bg-surface p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <div className="text-lg font-bold">{open.receiptNo}</div>
                <div className="text-sm text-stone-500">{fmtKes(open.total)}</div>
              </div>
              <button type="button" aria-label="Close" className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100" onClick={() => setOpen(null)}><X size={18} /></button>
            </div>
            <pre className="overflow-x-auto rounded-2xl border border-stone-200 bg-paper p-3 font-mono text-xs leading-snug">{saleReceiptText(open, shop, byCount)}</pre>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} className={btnCls('secondary')} onClick={() => void reprint(saleReceiptText(open, shop, byCount))}><Printer size={16} /> Print again</button>
              <button type="button" className={btnCls()} onClick={() => setOpen(null)}>Close</button>
            </div>
            {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
