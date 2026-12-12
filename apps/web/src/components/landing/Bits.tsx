'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** True once the element has scrolled into view (stays true, so animations play once). */
export function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

/** Fades and slides its children up when they scroll into view. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.15);
  return (
    <div ref={ref} className={`lp-reveal ${seen ? 'lp-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** A number that counts up to its value, once, when it scrolls into view (or whenever `to` changes). */
export function CountUp({ to, duration = 1200, prefix = '', suffix = '', className = '', startOnView = true }: { to: number; duration?: number; prefix?: string; suffix?: string; className?: string; startOnView?: boolean }) {
  const [ref, seen] = useInView<HTMLSpanElement>(0.4);
  const [val, setVal] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (startOnView && !seen) return;
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(a + (to - a) * eased);
      setVal(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, seen, duration, startOnView]);
  return (
    <span ref={ref} className={className}>
      {prefix}
      {val.toLocaleString('en-KE')}
      {suffix}
    </span>
  );
}

/** Animated week chart: bars grow, a line draws across them. Pure SVG + CSS. */
export function SalesChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const vals = [42, 55, 38, 64, 72, 95, 80];
  const W = 420;
  const H = 190;
  const bw = 34;
  const gap = (W - bw * 7) / 8;
  const pts = vals.map((v, i) => [gap + i * (bw + gap) + bw / 2, H - 24 - (v / 100) * (H - 50)] as const);
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <div ref={ref} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Sales for the week, growing towards the weekend">
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2={W} y1={H - 24 - g * (H - 50)} y2={H - 24 - g * (H - 50)} className="stroke-stone-200" strokeDasharray="4 5" />
        ))}
        {vals.map((v, i) => {
          const h = (v / 100) * (H - 50);
          return (
            <g key={i}>
              <rect
                x={gap + i * (bw + gap)}
                y={H - 24 - h}
                width={bw}
                height={h}
                rx="8"
                className="fill-brand-200"
                style={{ transformBox: 'fill-box', transformOrigin: 'bottom', transform: seen ? 'scaleY(1)' : 'scaleY(0)', transition: `transform 900ms cubic-bezier(.2,.8,.2,1) ${i * 90}ms` }}
              />
              <text x={gap + i * (bw + gap) + bw / 2} y={H - 6} textAnchor="middle" className="fill-stone-500" fontSize="11">
                {days[i]}
              </text>
            </g>
          );
        })}
        <path
          d={path}
          fill="none"
          className="stroke-brand-600"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={seen ? 0 : 1}
          style={{ transition: 'stroke-dashoffset 1600ms ease-out 500ms' }}
        />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4.5" className="fill-surface stroke-brand-600" strokeWidth="2.5" style={{ opacity: seen ? 1 : 0, transition: `opacity 300ms ${700 + i * 160}ms` }} />
        ))}
      </svg>
    </div>
  );
}

/** Stock bars that slowly rise and fall, like a shelf being sold from and refilled. */
export function StockBars() {
  const items: { name: string; start: number; style: CSSProperties }[] = [
    { name: 'Beef', start: 82, style: { animationDelay: '0s' } },
    { name: 'Goat meat', start: 54, style: { animationDelay: '-1.4s' } },
    { name: 'Tilapia', start: 31, style: { animationDelay: '-2.6s' } },
    { name: 'Maize flour', start: 67, style: { animationDelay: '-3.5s' } },
  ];
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.name}>
          <div className="mb-1 flex justify-between text-xs text-stone-500">
            <span>{it.name}</span>
            <span className="lp-stock-label" style={it.style}>left</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
            <div className="lp-stock-bar h-full rounded-full bg-brand-500" style={{ ...it.style, width: `${it.start}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
