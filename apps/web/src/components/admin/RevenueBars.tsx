'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtCompact, fmtKes } from '@/lib/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const label = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;

/** Subscription money received, per month */
export default function RevenueBars({ months }: { months: { month: string; revenue: number }[] }) {
  const rows = months.map((m) => ({ ...m, label: label(m.month) }));
  return (
    <div style={{ height: 190 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFE8E4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#78716C' }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#78716C' }} tickFormatter={fmtCompact} width={44} />
          <Tooltip
            cursor={{ fill: '#FEF3F2' }}
            formatter={(v) => [fmtKes(Number(v), 0), 'Received']}
            contentStyle={{ borderRadius: 12, border: '1px solid #E7E5E4', fontSize: 12 }}
          />
          <Bar dataKey="revenue" fill="#D92D20" radius={[8, 8, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
