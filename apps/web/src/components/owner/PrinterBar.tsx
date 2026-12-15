'use client';

import { Printer, Unplug } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { btnCls } from '@/components/ui';
import { canBle, canSerial, connectBle, connectSerial, disconnectPrinter, printerName, printTest, reconnectSerial, subscribePrinter } from '@/lib/thermal';

/** Connect a thermal printer for one-tap printing. Hidden on browsers that cannot do it (iPhone, Safari). */
export default function PrinterBar({ shopName }: { shopName: string }) {
  const name = useSyncExternalStore(subscribePrinter, printerName, () => null);
  const [ok, setOk] = useState(false);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setOk(canSerial() || canBle());
    void reconnectSerial();
  }, []);

  async function run(f: () => Promise<void>) {
    setMsg(null);
    try {
      await f();
      setOpen(false);
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Could not connect.';
      if (!/cancel|chosen|No device selected|NotFoundError/i.test(m)) setMsg(m);
    }
  }

  if (!ok) return null;
  return (
    <div className="rounded-2xl border border-stone-200 bg-surface px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-stone-600">
          <Printer size={16} />
          {name ? <span>Printer: <span className="font-semibold text-ink">{name}</span></span> : <span>No printer connected. Receipts use the browser print.</span>}
        </div>
        {name ? (
          <div className="flex gap-2">
            <button type="button" className={`${btnCls('secondary')} !px-3 !py-1.5 !text-xs`} onClick={() => run(() => printTest(shopName))}>Test print</button>
            <button type="button" className={`${btnCls('secondary')} !px-3 !py-1.5 !text-xs`} onClick={() => void disconnectPrinter()}><Unplug size={13} /> Disconnect</button>
          </div>
        ) : (
          <button type="button" className={`${btnCls('secondary')} !px-3 !py-1.5 !text-xs`} onClick={() => setOpen((o) => !o)}>Connect printer</button>
        )}
      </div>
      {open && !name ? (
        <div className="mt-3 space-y-2 border-t border-stone-200 pt-3 text-xs text-stone-600">
          <p>Switch the printer on first. If it asks for a PIN, it is usually 0000.</p>
          <div className="flex flex-wrap gap-2">
            {canSerial() ? <button type="button" className={`${btnCls()} !px-3 !py-1.5 !text-xs`} onClick={() => run(connectSerial)}>Paired or USB printer</button> : null}
            {canBle() ? <button type="button" className={`${btnCls('secondary')} !px-3 !py-1.5 !text-xs`} onClick={() => run(connectBle)}>Bluetooth (BLE) printer</button> : null}
          </div>
          <p>On a computer, pair the printer in the computer&apos;s Bluetooth settings first, then pick &quot;Paired or USB printer&quot;. Many cheap printers only work this way. On an Android phone, try &quot;Bluetooth (BLE) printer&quot;.</p>
        </div>
      ) : null}
      {msg ? <p className="mt-2 text-xs text-red-600">{msg}</p> : null}
    </div>
  );
}
