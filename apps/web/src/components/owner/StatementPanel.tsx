'use client';

import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { selectedBranch } from '@/lib/client';
import { Card, Notice, btnCls, inputCls, labelCls } from '@/components/ui';

const DAY_MS = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => fromMs(toMs(d) + n * DAY_MS);

/** The quick choices above the date boxes. All dates are the shop's own calendar days. */
function presets(today: string): { label: string; from: string; to: string }[] {
  const t = new Date(`${today}T00:00:00Z`);
  const weekday = (t.getUTCDay() + 6) % 7; // Monday = 0
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(monthStart, -1);
  const lastMonthStart = `${lastMonthEnd.slice(0, 7)}-01`;
  return [
    { label: 'Today', from: today, to: today },
    { label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { label: 'This week', from: addDays(today, -weekday), to: today },
    { label: 'Last 7 days', from: addDays(today, -6), to: today },
    { label: 'This month', from: monthStart, to: today },
    { label: 'Last month', from: lastMonthStart, to: lastMonthEnd },
  ];
}

export default function StatementPanel({ today }: { today: string }) {
  const list = presets(today);
  const [from, setFrom] = useState(list[4].from);
  const [to, setTo] = useState(list[4].to);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const days = (toMs(to) - toMs(from)) / DAY_MS + 1;
  const problem = !from || !to ? 'Pick both dates.' : days < 1 ? 'The end date cannot be before the start date.' : days > 366 ? 'Pick a period of one year or less.' : to > today ? 'The end date cannot be in the future.' : null;

  async function download() {
    if (problem) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(`/api/proxy/reports/statement?from=${from}&to=${to}${selectedBranch() ? `&branchId=${selectedBranch()}` : ''}`);
      if (!res.ok) {
        let msg = 'Could not create the statement. Please try again.';
        try {
          const j = await res.json();
          msg = Array.isArray(j.message) ? j.message.join(' ') : (j.message ?? msg);
        } catch {
          /* keep the default message */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `statement-${from}-to-${to}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDone(`Downloaded statement for ${from} to ${to}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the statement.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <h2 className="mb-1 text-base font-semibold">Choose the period</h2>
        <p className="mb-4 text-sm text-stone-600">Pick a quick choice, or set your own dates.</p>

        <div className="mb-5 flex flex-wrap gap-2">
          {list.map((p) => {
            const on = p.from === from && p.to === to;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setFrom(p.from);
                  setTo(p.to);
                  setDone(null);
                }}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-surface text-stone-700 hover:border-brand-300 hover:bg-brand-50'}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sfrom" className={labelCls}>From</label>
            <input id="sfrom" type="date" className={inputCls} value={from} max={today} onChange={(e) => { setFrom(e.target.value); setDone(null); }} />
          </div>
          <div>
            <label htmlFor="sto" className={labelCls}>To (included)</label>
            <input id="sto" type="date" className={inputCls} value={to} max={today} onChange={(e) => { setTo(e.target.value); setDone(null); }} />
          </div>
        </div>

        {problem ? <p className="mt-3 text-sm text-red-700">{problem}</p> : <p className="mt-3 text-sm text-stone-500">{days} {days === 1 ? 'day' : 'days'} selected.</p>}
        {error ? <div className="mt-3"><Notice tone="error">{error}</Notice></div> : null}
        {done ? <div className="mt-3"><Notice tone="success">{done}</Notice></div> : null}

        <button type="button" onClick={download} disabled={busy || !!problem} className={`${btnCls('primary')} mt-5 inline-flex items-center gap-2`}>
          <Download size={16} />
          {busy ? 'Preparing…' : 'Download PDF'}
        </button>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 text-brand-700">
          <FileText size={18} />
          <h2 className="text-base font-semibold text-stone-900">What is in it</h2>
        </div>
        <ul className="space-y-2 text-sm text-stone-600">
          <li>Total sales, split into cash, M-Pesa and credit</li>
          <li>Expenses by type, and sales minus expenses</li>
          <li>Sales by item and by cashier</li>
          <li>Daily cash counts and any differences</li>
          <li>Customers who owe the shop today</li>
          <li>Every sale, with date, receipt and cashier</li>
        </ul>
        <p className="mt-4 text-xs text-stone-500">Statements cover up to one year at a time. Only the owner can download them.</p>
      </Card>
    </div>
  );
}
