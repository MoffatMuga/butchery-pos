import { Scale } from 'lucide-react';

/** The Kilo Pay POS mark: a weighing scale on the brand colour */
export default function Logo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Scale size={Math.round(size * 0.55)} strokeWidth={2.2} />
    </span>
  );
}
