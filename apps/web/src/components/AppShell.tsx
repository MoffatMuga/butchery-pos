'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Boxes,
  CreditCard,
  LifeBuoy,
  Store,
  Building2,
  Calculator,
  Camera,
  FileText,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  Receipt,
  ShoppingCart,
  Settings,
  Tags,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { call } from '@/lib/client';
import type { SessionUser } from '@/lib/types';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/businesses', label: 'Businesses', icon: Building2 },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
  { href: '/admin/statistics', label: 'Statistics', icon: TrendingUp },
];

const OWNER_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Today', icon: LayoutDashboard },
  { href: '/sell', label: 'Sell', icon: ShoppingCart },
  { href: '/statistics', label: 'Statistics', icon: BarChart3 },
  { href: '/sales', label: 'Sales', icon: Receipt },
  { href: '/stock', label: 'Stock', icon: Boxes },
  { href: '/expenses', label: 'Expenses', icon: Wallet },
  { href: '/closes', label: 'Daily close', icon: Calculator },
  { href: '/customers', label: 'Customers', icon: Handshake },
  { href: '/statements', label: 'Statements', icon: FileText },
  { href: '/products', label: 'Products', icon: Tags },
  { href: '/team', label: 'Team', icon: Users },
  { href: '/branches', label: 'Branches', icon: Store },
  { href: '/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/help', label: 'Help', icon: LifeBuoy },
  { href: '/settings', label: 'Settings', icon: Settings },
];

/** Shrinks a picked photo to a small square in the browser, so only a few KB are stored. */
async function toSmallSquare(file: File, size = 160): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot read that picture.');
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function Avatar({ name, src, size = 44 }: { name: string; src: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="rounded-full object-cover ring-2 ring-brand-300/50" style={{ width: size, height: size }} />
  ) : (
    <span
      className="flex items-center justify-center rounded-full bg-brand-500/90 font-semibold text-white ring-2 ring-brand-300/50"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials || '?'}
    </span>
  );
}

export default function AppShell({ user, avatar, tracksStock = true, children }: { user: SessionUser; avatar: string | null; tracksStock?: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(avatar);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nav = user.role === 'SUPER_ADMIN' ? ADMIN_NAV : OWNER_NAV.filter((n) => tracksStock || n.href !== '/stock');

  // the everyday pages sit in the phone's bottom bar; the rest live in the side menu
  const tabHrefs = user.role === 'SUPER_ADMIN' ? ADMIN_NAV.slice(0, 4).map((n) => n.href) : ['/dashboard', '/sell', '/sales', '/stock'];
  const tabs = tabHrefs.map((h) => nav.find((n) => n.href === h)).filter((n): n is NavItem => !!n);

  // /admin must only light up on its own page, the others also match their sub-pages
  const isActive = (href: string) => (href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(href + '/'));

  const inMore = !tabs.some((t) => isActive(t.href));

  // close the side menu after choosing a page, on Escape, and stop the page behind it scrolling
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  async function signOut() {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await toSmallSquare(file);
      await call('POST', 'auth/avatar', { avatar: dataUrl });
      setPhoto(dataUrl);
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not save the picture.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="min-h-screen md:flex md:gap-0 md:p-3">
      {/* wide screens: a floating dark sidebar in the theme colour */}
      <aside className="keep-light sticky top-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#0B4A37] via-[#073B2C] to-[#04271D] text-white shadow-xl md:flex">
        <div className="flex items-center gap-3 px-6 pb-4 pt-6">
          <Logo size={40} />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight">Kilo Pay POS</div>
            <div className="text-[11px] text-brand-200/80">{user.role === 'SUPER_ADMIN' ? 'Platform admin' : 'Business owner'}</div>
          </div>
        </div>

        <div className="px-6 pb-2 pt-3 text-[10px] font-medium uppercase tracking-[0.14em] text-brand-200/50">Navigation</div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
          {nav.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active ? 'bg-brand-50 text-brand-700 shadow-sm' : 'text-brand-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.4 : 2} className={active ? 'text-brand-600' : 'text-brand-200/70 group-hover:text-white'} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* profile */}
        <div className="m-3 rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="group relative shrink-0 rounded-full"
              aria-label="Change profile photo"
              title="Change profile photo"
            >
              <Avatar name={user.name} src={photo} />
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
                <Camera size={16} />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{user.name}</div>
              <div className="truncate text-[11px] text-brand-200/70">{user.businessName ?? user.phone}</div>
            </div>
            <ThemeToggle onDark />
            <button
              onClick={signOut}
              disabled={signingOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-xl p-2 text-brand-200/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <LogOut size={17} />
            </button>
          </div>
          {photoError ? <div className="mt-2 text-[11px] text-brand-200">{photoError}</div> : null}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        </div>
      </aside>

      <div className="min-w-0 flex-1 md:pl-5">
        {/* phones: a slim top bar, a bottom tab bar for the everyday pages, and a side drawer for everything else */}
        <header className="keep-light sticky top-0 z-20 bg-gradient-to-b from-[#0B4A37] to-[#073B2C] text-white md:hidden">
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Logo size={30} />
              <span className="truncate text-sm font-semibold">{user.businessName ?? 'Kilo Pay POS'}</span>
            </div>
            <div className="flex items-center gap-1">
              <ThemeToggle onDark />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Change profile photo">
                <Avatar name={user.name} src={photo} size={32} />
              </button>
            </div>
          </div>
        </header>

        <nav className="keep-light fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#073B2C] pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-4px_20px_rgba(0,0,0,0.18)] md:hidden" aria-label="Main">
          <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href} className="flex-1">
                  <Link href={item.href} aria-current={active ? 'page' : undefined} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium">
                    <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-brand-50 text-brand-600' : 'text-brand-100/80'}`}>
                      <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                    </span>
                    <span className={active ? 'text-white' : 'text-brand-100/70'}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
            <li className="flex-1">
              <button type="button" onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen} className="flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-medium">
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${inMore ? 'bg-brand-50 text-brand-600' : 'text-brand-100/80'}`}>
                  <Menu size={19} />
                </span>
                <span className={inMore ? 'text-white' : 'text-brand-100/70'}>Menu</span>
              </button>
            </li>
          </ul>
        </nav>

        {menuOpen ? (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
            <div className="keep-light absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-gradient-to-b from-[#0B4A37] via-[#073B2C] to-[#04271D] text-white shadow-2xl">
              <div className="flex items-center justify-between px-5 pb-3 pt-5">
                <div className="flex items-center gap-3">
                  <Logo size={36} />
                  <div className="leading-tight">
                    <div className="text-[15px] font-semibold">Kilo Pay POS</div>
                    <div className="text-[11px] text-brand-200/80">{user.role === 'SUPER_ADMIN' ? 'Platform admin' : 'Business owner'}</div>
                  </div>
                </div>
                <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="rounded-xl p-2 text-brand-100 hover:bg-white/10"><X size={20} /></button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="All pages">
                {nav.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-medium ${active ? 'bg-brand-50 text-brand-700' : 'text-brand-100/85 active:bg-white/10'}`}>
                      <Icon size={19} className={active ? 'text-brand-600' : 'text-brand-200/70'} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="m-3 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-3 ring-1 ring-white/10">
                <Avatar name={user.name} src={photo} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{user.name}</div>
                  <div className="truncate text-[11px] text-brand-200/70">{user.businessName ?? user.phone}</div>
                </div>
                <button onClick={signOut} disabled={signingOut} aria-label="Sign out" className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-brand-100 hover:bg-white/10 disabled:opacity-50">
                  <LogOut size={16} /> Sign out
                </button>
              </div>
              {photoError ? <div className="px-5 pb-3 text-[11px] text-brand-200">{photoError}</div> : null}
            </div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 md:px-4 md:py-5">{children}</main>
      </div>
    </div>
  );
}
