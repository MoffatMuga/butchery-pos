import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { BusinessStatus } from '@/lib/types';

// Shared class strings, so every form and table looks the same
export const inputCls =
  'w-full rounded-xl border border-stone-300 bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-400 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-stone-100';
export const labelCls = 'mb-1.5 block text-xs font-medium text-stone-600';
export const thCls = 'px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-stone-500 whitespace-nowrap';
export const tdCls = 'px-4 py-3 align-middle';

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export function btnCls(variant: BtnVariant = 'primary', small = false): string {
  const base = `inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none ${small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'}`;
  const v: Record<BtnVariant, string> = {
    primary: 'bg-brand-600 text-white hover:bg-[#B42318]',
    secondary: 'border border-stone-300 bg-surface text-ink hover:bg-stone-50',
    danger: 'border border-brand-300 bg-surface text-brand-700 hover:bg-brand-50',
    ghost: 'text-brand-700 hover:bg-brand-50',
  };
  return `${base} ${v[variant]}`;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-stone-200/80 bg-surface shadow-[0_1px_2px_rgba(60,20,15,0.04)] ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  tone = 'default',
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'brand' | 'warn';
  icon?: LucideIcon;
}) {
  const tones = {
    default: 'bg-surface border-stone-200',
    brand: 'bg-brand-600 border-brand-600 text-white',
    warn: 'bg-amber-50 border-amber-200',
  }[tone];
  const sub = tone === 'brand' ? 'text-brand-100' : 'text-stone-500';
  return (
    <div className={`rounded-3xl border p-4 sm:p-5 ${tones}`}>
      <div className={`flex items-center justify-between text-xs font-medium ${sub}`}>
        {label}
        {Icon ? <Icon size={16} className={tone === 'brand' ? 'text-white/80' : 'text-brand-500'} /> : null}
      </div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      {hint ? <div className={`mt-0.5 text-xs ${sub}`}>{hint}</div> : null}
    </div>
  );
}

export function Pill({ children, tone = 'gray' }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' | 'gray' }) {
  const t = {
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-stone-200 text-stone-700',
  }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${t}`}>{children}</span>;
}

export function StatusPill({ status }: { status: BusinessStatus }) {
  return status === 'ACTIVE' ? <Pill tone="green">Active</Pill> : <Pill tone="red">Suspended</Pill>;
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success' | 'warn'; children: ReactNode }) {
  const t = {
    info: 'border-stone-200 bg-stone-50 text-stone-700',
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${t}`}>{children}</div>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-6 py-12 text-center">
      <div className="text-sm font-medium">{title}</div>
      {hint ? <div className="mt-1 text-sm text-stone-500">{hint}</div> : null}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-center justify-between">
      <h2 className="text-base font-semibold">{children}</h2>
      {right}
    </div>
  );
}

/** Horizontal bar used inside tables to show a share, e.g. each business's part of the total */
export function ShareBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-28 overflow-hidden rounded-full bg-stone-100">
      <div className="h-full rounded-full bg-brand-500" style={{ width: `${value > 0 ? pct : 0}%` }} />
    </div>
  );
}
