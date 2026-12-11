'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { btnCls, Card, inputCls, labelCls, Notice } from '@/components/ui';
import { call } from '@/lib/client';
import type { ShopDetails } from '@/lib/types';

const DEFAULT_FOOTER = 'Thank you, karibu tena!';

export default function ShopDetailsForm({ shop }: { shop: ShopDetails }) {
  const router = useRouter();
  const [phone, setPhone] = useState(shop.phone ?? '');
  const [address, setAddress] = useState(shop.address ?? '');
  const [footer, setFooter] = useState(shop.receiptFooter ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await call('PATCH', 'shop', { phone, address, receiptFooter: footer });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <Card className="p-5">
        <form onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor="sphone" className={labelCls}>Shop phone number</label>
            <input id="sphone" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} placeholder="07XX XXX XXX" />
          </div>
          <div>
            <label htmlFor="saddr" className={labelCls}>Address or location</label>
            <input id="saddr" className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={80} placeholder="e.g. Rangwe Market, Homa Bay" />
          </div>
          <div>
            <label htmlFor="sfoot" className={labelCls}>Message at the bottom of the receipt</label>
            <input id="sfoot" className={inputCls} value={footer} onChange={(e) => setFooter(e.target.value)} maxLength={60} placeholder={DEFAULT_FOOTER} />
          </div>
          <button type="submit" disabled={busy} className={btnCls('primary')}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          <p className="text-xs text-stone-500">Phones pick this up the next time they sync (the shop name comes from your account).</p>
          {error ? <Notice tone="error">{error}</Notice> : null}
          {saved ? <Notice tone="success">Saved. New receipts will carry these details.</Notice> : null}
        </form>
      </Card>

      <div>
        <div className="mb-2 text-xs font-medium text-stone-600">Receipt preview</div>
        <pre className="overflow-x-auto rounded-2xl border border-stone-200 bg-surface p-4 font-mono text-xs leading-5 text-stone-800">
{`${center(shop.name.toUpperCase())}
${address.trim() ? center(address.trim()) + '\n' : ''}${phone.trim() ? center('Tel: ' + phone.trim()) + '\n' : ''}${center('SALES RECEIPT')}
--------------------------------
Beef             1.250 kg
  @ 700.00          875.00
--------------------------------
TOTAL            KES 875.00

${center(footer.trim() || DEFAULT_FOOTER)}`}
        </pre>
      </div>
    </div>
  );
}

function center(t: string, width = 32) {
  const text = t.length > width ? t.slice(0, width) : t;
  return ' '.repeat(Math.floor((width - text.length) / 2)) + text;
}
