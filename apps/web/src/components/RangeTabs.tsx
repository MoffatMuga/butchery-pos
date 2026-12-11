import Link from 'next/link';

/** 7 / 30 / 90 day switch. A plain link, so it works without JavaScript and the page stays shareable. */
export default function RangeTabs({
  basePath,
  current,
  extraParams = {},
  options = [7, 30, 90],
}: {
  basePath: string;
  current: number;
  extraParams?: Record<string, string | undefined>;
  options?: number[];
}) {
  return (
    <div className="inline-flex rounded-xl border border-stone-200 bg-surface p-1" role="group" aria-label="Time range">
      {options.map((d) => {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(extraParams)) if (v) qs.set(k, v);
        qs.set('days', String(d));
        const active = d === current;
        return (
          <Link
            key={d}
            href={`${basePath}?${qs.toString()}`}
            aria-current={active ? 'page' : undefined}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              active ? 'bg-brand-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {d} days
          </Link>
        );
      })}
    </div>
  );
}

export function parseDays(value: string | string[] | undefined, fallback = 30): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n >= 1 && n <= 180 ? n : fallback;
}
