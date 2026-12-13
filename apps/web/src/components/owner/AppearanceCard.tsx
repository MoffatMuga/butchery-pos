'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card } from '@/components/ui';

type Mode = 'light' | 'dark' | 'system';
const CHOICES: { mode: Mode; icon: LucideIcon; label: string }[] = [
  { mode: 'light', icon: Sun, label: 'Light mode' },
  { mode: 'dark', icon: Moon, label: 'Dark mode' },
  { mode: 'system', icon: Monitor, label: 'Follow device setting' },
];

export function applyTheme(mode: Mode) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** Light, dark, or follow the device: three icons. The choice is remembered in this browser. */
export default function AppearanceCard() {
  const [mode, setMode] = useState<Mode>('system');
  useEffect(() => {
    try {
      const v = localStorage.getItem('theme');
      if (v === 'light' || v === 'dark' || v === 'system') setMode(v);
    } catch {
      /* private mode */
    }
  }, []);
  // while on "follow device", react when the device switches
  useEffect(() => {
    if (mode !== 'system') return;
    const q = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, [mode]);

  function pick(m: Mode) {
    setMode(m);
    applyTheme(m);
    try {
      localStorage.setItem('theme', m);
    } catch {
      /* the choice just lasts until the page closes */
    }
  }

  return (
    <Card className="p-5">
      <p className="text-sm text-stone-500">Light, dark, or follow this device.</p>
      <div className="mt-3 flex gap-3" role="group" aria-label="Appearance">
        {CHOICES.map(({ mode: m, icon: Icon, label }) => {
          const on = mode === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => pick(m)}
              aria-label={label}
              aria-pressed={on}
              title={label}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-surface text-stone-600 hover:bg-stone-50'}`}
            >
              <Icon size={20} />
            </button>
          );
        })}
      </div>
    </Card>
  );
}
