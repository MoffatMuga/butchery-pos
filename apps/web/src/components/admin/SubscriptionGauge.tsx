/**
 * Half-circle gauge: how many shops are active, on trial, or not active. The big number is the
 * share of ACTIVE shops out of all shops.
 */
export interface GaugeData {
  total: number;
  active: number;
  trial: number;
  notActive: number;
  activePercent: number;
}

const R = 92;
const CX = 110;
const CY = 112;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

export default function SubscriptionGauge({ data }: { data: GaugeData }) {
  const { total } = data;
  // each segment as a share of the half circle (0..100), with a hair of space between segments
  const parts = [
    { key: 'active', value: data.active, color: '#047857' },
    { key: 'trial', value: data.trial, color: '#6EE7B7' },
    { key: 'notActive', value: data.notActive, color: '#57534E' },
  ];
  let start = 0;
  const arcs = parts
    .filter((p) => p.value > 0)
    .map((p) => {
      const len = total ? (p.value / total) * 100 : 0;
      const gap = parts.filter((x) => x.value > 0).length > 1 ? 0.8 : 0;
      const el = { ...p, dash: Math.max(len - gap, 0.1), offset: -start };
      start += len;
      return el;
    });

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 130" className="w-full max-w-[260px]" role="img" aria-label={`${data.activePercent}% of shops are active`}>
        <path d={ARC} pathLength={100} fill="none" stroke="rgb(var(--c-stone-100))" strokeWidth={22} />
        {total > 0
          ? arcs.map((a) => (
              <path key={a.key} d={ARC} pathLength={100} fill="none" stroke={a.color} strokeWidth={22} strokeDasharray={`${a.dash} ${100 - a.dash}`} strokeDashoffset={a.offset} />
            ))
          : null}
        <text x={CX} y={CY - 22} textAnchor="middle" fontSize="40" fontWeight="600" fill="rgb(var(--c-ink))">
          {data.activePercent}
          <tspan fontSize="20" fill="rgb(var(--c-stone-500))">
            %
          </tspan>
        </text>
        <text x={CX} y={CY - 2} textAnchor="middle" fontSize="11" fill="rgb(var(--c-stone-500))">
          {data.active} of {total} shops active
        </text>
      </svg>
      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-stone-600">
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-full bg-brand-600" /> Active {data.active}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-full bg-brand-300" /> On trial {data.trial}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-full bg-[#57534E]" /> Not active {data.notActive}
        </span>
      </div>
    </div>
  );
}
