/** The Kilo Pay POS mark: a plain "K" on the brand colour, neutral enough for any kind of shop. */
export default function Logo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-extrabold leading-none text-white shadow-sm ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.55) }}
      aria-hidden
    >
      K
    </span>
  );
}
