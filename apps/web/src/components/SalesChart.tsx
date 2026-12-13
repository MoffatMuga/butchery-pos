'use client';

import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayRow } from '@/lib/types';
import { fmtCompact, fmtDayLong, fmtDayShort, fmtKes, fmtKg } from '@/lib/format';

type Metric = 'revenue' | 'salesCount' | 'soldKg';

const METRICS: { key: Metric; label: string; axis: (n: number) => string }[] = [
  { key: 'revenue', label: 'Sales (KES)', axis: fmtCompact },
  { key: 'salesCount', label: 'Number of sales', axis: (n) => String(Math.round(n)) },
  { key: 'soldKg', label: 'Kg sold', axis: fmtCompact },
];

export default function SalesChart({ data, height = 300 }: { data: DayRow[]; height?: number }) {
  const [metric, setMetric] = useState<Metric>('revenue');
  const current = METRICS.find((m) => m.key === metric)!;
  const rows = useMemo(() => data.map((d) => ({ ...d, label: fmtDayShort(d.date) })), [data]);
  const empty = data.every((d) => d.salesCount === 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Chart metric">
        {METRICS.map((m) => (
          <button
            key={m.key}
            role="tab"
            aria-selected={metric === m.key}
            onClick={() => setMetric(m.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              metric === m.key ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {empty ? (
        <div className="flex items-center justify-center rounded-xl bg-stone-50 text-sm text-stone-500" style={{ height }}>
          No sales in this period yet
        </div>
      ) : (
        <div style={{ height }} role="img" aria-label={`Bar chart of ${current.label} per day`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e7e5e4" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
                tick={{ fontSize: 11, fill: 'rgb(var(--c-stone-500))' }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={44}
                allowDecimals={metric !== 'salesCount'}
                tickFormatter={current.axis}
                tick={{ fontSize: 11, fill: 'rgb(var(--c-stone-500))' }}
              />
              <Tooltip
                cursor={{ fill: 'rgb(var(--c-brand-50))' }}
                content={(props) => {
                  const row = props.payload?.[0]?.payload as (DayRow & { label: string }) | undefined;
                  if (!props.active || !row) return null;
                  return (
                    <div className="rounded-xl border border-stone-200 bg-surface px-3 py-2 text-xs shadow-md">
                      <div className="mb-1 font-semibold">{fmtDayLong(row.date)}</div>
                      <div>{fmtKes(row.revenue)}</div>
                      <div className="text-stone-500">
                        {row.salesCount} {row.salesCount === 1 ? 'sale' : 'sales'} · {fmtKg(row.soldKg)}
                      </div>
                    </div>
                  );
                }}
              />
              <Bar dataKey={metric} fill="#047857" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
