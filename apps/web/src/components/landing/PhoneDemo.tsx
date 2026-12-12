'use client';

import { Check, Printer, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CountUp } from './Bits';

const ITEMS = [
  { name: 'Beef', qty: '2.500 kg', price: 1500 },
  { name: 'Goat meat', qty: '1.200 kg', price: 840 },
  { name: 'Liver', qty: '0.800 kg', price: 360 },
];
const CASH = 3000;
// 0 empty, 1-3 items arrive, 4 cash typed, 5 press print, 6 receipt out, 7 hold
const STEP_MS = [900, 1000, 1000, 1000, 1400, 900, 2600, 600];

/** A phone that sells by itself: items drop in, the total counts up, cash and change appear, a receipt prints. Loops. */
export default function PhoneDemo() {
  const [step, setStep] = useState(0);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setStep(6);
      return;
    }
    const t = setTimeout(() => setStep((s) => (s + 1) % STEP_MS.length), STEP_MS[step]);
    return () => clearTimeout(t);
  }, [step]);

  useEffect(() => {
    const id = setInterval(() => setOffline((o) => !o), 4200);
    return () => clearInterval(id);
  }, []);

  const shown = Math.min(step, 3);
  const total = ITEMS.slice(0, shown).reduce((s, i) => s + i.price, 0);
  const total3 = ITEMS.reduce((s, i) => s + i.price, 0);

  return (
    <div className="relative mx-auto w-[268px] sm:w-[290px]">
      <div className="lp-float relative rounded-[38px] bg-[#111827] p-3 shadow-2xl shadow-black/30 ring-1 ring-white/10">
        <div className="absolute left-1/2 top-3 z-20 h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-[#111827]" />
        <div className="relative h-[520px] overflow-hidden rounded-[28px] bg-paper text-ink">
          {/* status row */}
          <div className="flex items-center justify-between px-5 pt-5 text-[11px] text-stone-500">
            <span className="font-semibold text-ink">Sell</span>
            <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors ${offline ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>
              {offline ? <WifiOff size={11} /> : <Wifi size={11} />}
              {offline ? 'Offline: saved' : 'Online'}
            </span>
          </div>

          <div className="px-4 pt-3">
            <div className="rounded-2xl border border-stone-200 bg-surface p-3">
              {ITEMS.map((it, i) => (
                <div
                  key={it.name}
                  className="flex items-center justify-between border-b border-dashed border-stone-200 py-2 text-[13px] last:border-0"
                  style={{ opacity: i < shown ? 1 : 0, transform: i < shown ? 'none' : 'translateY(10px)', transition: 'all 450ms cubic-bezier(.2,.8,.2,1)', height: 38 }}
                >
                  <span>
                    <span className="font-medium">{it.name}</span>
                    <span className="ml-2 text-xs text-stone-500">{it.qty}</span>
                  </span>
                  <span className="font-semibold">KES {it.price.toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-2xl border border-brand-200 bg-brand-50 p-3 text-center">
              <div className="text-[11px] uppercase tracking-wider text-brand-800">Total</div>
              <div className="text-3xl font-bold text-brand-600">
                KES <CountUp to={total} duration={600} startOnView={false} />
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-stone-200 bg-surface p-3 text-[13px]" style={{ opacity: step >= 4 ? 1 : 0.35, transition: 'opacity 400ms' }}>
              <div className="flex justify-between">
                <span className="text-stone-500">Cash received</span>
                <span className="font-semibold">KES {step >= 4 ? CASH.toLocaleString() : '0'}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-stone-500">Change</span>
                <span className="font-semibold text-green-700">KES {step >= 4 ? (CASH - total3).toLocaleString() : '0'}</span>
              </div>
            </div>
          </div>

          <div className="absolute inset-x-4 bottom-5">
            <div className={`flex items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 text-sm font-semibold text-white transition-transform duration-200 ${step === 5 ? 'scale-95 brightness-90' : ''}`}>
              <Printer size={16} /> Print receipt
            </div>
          </div>

          {/* the receipt slides up over the screen */}
          <div
            className="absolute inset-x-6 bottom-0 z-10 rounded-t-xl bg-white px-4 pb-6 pt-4 text-[11px] leading-5 text-stone-800 shadow-2xl"
            style={{ transform: step === 6 ? 'translateY(-34px)' : 'translateY(110%)', transition: 'transform 700ms cubic-bezier(.2,.8,.2,1)', fontFamily: 'ui-monospace, Menlo, monospace' }}
          >
            <div className="text-center font-bold">KILO PAY BUTCHERY</div>
            <div className="text-center text-stone-500">Receipt #0148</div>
            <div className="my-1 border-t border-dashed border-stone-400" />
            {ITEMS.map((i) => (
              <div key={i.name} className="flex justify-between">
                <span>{i.name} {i.qty}</span>
                <span>{i.price.toLocaleString()}</span>
              </div>
            ))}
            <div className="my-1 border-t border-dashed border-stone-400" />
            <div className="flex justify-between font-bold"><span>TOTAL</span><span>{total3.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Cash given</span><span>{CASH.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Change</span><span>{(CASH - total3).toLocaleString()}</span></div>
            <div className="mt-2 flex items-center justify-center gap-1 text-green-700"><Check size={12} /> Printed</div>
          </div>
        </div>
      </div>
    </div>
  );
}
