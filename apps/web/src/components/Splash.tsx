import Logo from '@/components/Logo';

/** Shown while a page is opening: the K mark pulses with a ring around it. */
export function Splash({ full = true }: { full?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-5 ${full ? 'fixed inset-0 z-50 bg-stone-50' : 'min-h-[50vh]'}`} role="status" aria-label="Loading">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-3xl bg-brand-400/30" />
        <span className="absolute inset-1 animate-pulse rounded-3xl border-2 border-brand-300" />
        <Logo size={64} className="animate-bounce [animation-duration:1.6s]" />
      </div>
      <div className="text-center">
        <div className="text-base font-semibold text-stone-800">Kilo Pay POS</div>
        <div className="mt-1 flex justify-center gap-1" aria-hidden>
          {[0, 150, 300].map((d) => (
            <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: `${d}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
