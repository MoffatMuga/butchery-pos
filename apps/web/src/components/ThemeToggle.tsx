'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

type Mode = 'light' | 'dark';

function current(): Mode {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** Light / dark switch. The choice is remembered in this browser; the first visit follows the device setting. */
export default function ThemeToggle({ floating = false, onDark = false, className = '' }: { floating?: boolean; onDark?: boolean; className?: string }) {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => setMode(current()), []);

  function toggle() {
    const next: Mode = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* private mode: the choice just lasts until the page closes */
    }
    setMode(next);
  }

  const label = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  const base = floating
    ? 'fixed right-3 top-3 z-40 rounded-full border border-stone-200 bg-surface p-2 text-stone-600 shadow-sm hover:text-brand-700'
    : onDark
      ? 'rounded-xl p-2 text-brand-200/80 transition-colors hover:bg-white/10 hover:text-white'
      : 'rounded-full p-2 text-stone-600 transition-colors hover:bg-stone-100 hover:text-ink';
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={`${base} ${className}`}>
      {mode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
