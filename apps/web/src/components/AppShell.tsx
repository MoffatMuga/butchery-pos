'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import type { SessionUser } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const ADMIN_NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: '🏠' },
  { href: '/admin/businesses', label: 'Businesses', icon: '🏢' },
  { href: '/admin/statistics', label: 'Statistics', icon: '📈' },
];

const OWNER_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: '📊' },
  { href: '/statistics', label: 'Statistics', icon: '📈' },
  { href: '/sales', label: 'Sales', icon: '🧾' },
  { href: '/stock', label: 'Stock', icon: '📦' },
  { href: '/expenses', label: 'Expenses', icon: '💸' },
  { href: '/closes', label: 'Daily close', icon: '🧮' },
  { href: '/customers', label: 'Customers', icon: '🤝' },
  { href: '/products', label: 'Products', icon: '🏷️' },
  { href: '/team', label: 'Team', icon: '👥' },
  { href: '/settings', label: 'Settings', icon: '⚙️' },
];

export default function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const nav = user.role === 'SUPER_ADMIN' ? ADMIN_NAV : OWNER_NAV;

  // /admin must only light up on its own page, the others also match their sub-pages
  const isActive = (href: string) => (href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(href + '/'));

  async function signOut() {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen md:flex">
      {/* wide screens: sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-stone-200 bg-white md:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-xl">🥩</div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">Butchery POS</div>
            <div className="text-xs text-stone-500">{user.role === 'SUPER_ADMIN' ? 'Platform admin' : 'Business owner'}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive(item.href) ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <span aria-hidden>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-stone-200 p-4">
          <div className="truncate text-sm font-medium">{user.name}</div>
          <div className="truncate text-xs text-stone-500">{user.businessName ?? user.phone}</div>
          <button onClick={signOut} disabled={signingOut} className="mt-3 text-xs font-medium text-brand-700 hover:underline disabled:opacity-50">
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* phones: a top bar with the menu as a scrolling row, since many owners will use this on a phone */}
        <header className="sticky top-0 z-20 border-b border-stone-200 bg-white md:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">🥩</span>
              <span className="text-sm font-semibold">{user.businessName ?? 'Butchery POS'}</span>
            </div>
            <button onClick={signOut} disabled={signingOut} className="text-xs font-medium text-brand-700">
              Sign out
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Main">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  isActive(item.href) ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
