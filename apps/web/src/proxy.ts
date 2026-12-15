import { NextRequest, NextResponse } from 'next/server';

/**
 * Runs before every page. A quick first gate: no login cookie means the login page, and each kind of
 * person is kept to their own area. (Pages and the API check again, this just saves a round trip.)
 */
const PUBLIC_INFO = new Set(['/terms', '/privacy', '/delete-account', '/forgot-password']);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasToken = Boolean(req.cookies.get('bp_token')?.value);

  let role: string | null = null;
  let pendingOwner = false; // signed up, but the shop is not created yet
  try {
    const u = JSON.parse(req.cookies.get('bp_user')?.value ?? 'null');
    role = u?.role ?? null;
    pendingOwner = role === 'OWNER' && !u?.businessId;
  } catch {
    role = null;
  }

  const home = role === 'SUPER_ADMIN' ? '/admin' : role === 'EMPLOYEE' ? '/sell' : '/dashboard';
  const go = (to: string) => NextResponse.redirect(new URL(to, req.url));

  // pages anyone may open without signing in
  if (PUBLIC_INFO.has(pathname)) return NextResponse.next();
  // an owner part-way through signing up can only finish signing up
  if (hasToken && pendingOwner) return pathname === '/signup' ? NextResponse.next() : go('/signup');
  if (pathname === '/login' || pathname === '/signup') return hasToken && role ? go(home) : NextResponse.next();
  // the front page is the public landing page for visitors who are not signed in
  if (pathname === '/' && (!hasToken || !role)) return NextResponse.next();
  if (!hasToken || !role) return go('/login');

  if (pathname === '/') return go(home);
  const inAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  // a cashier has the Sell and My sales screens
  if (role === 'EMPLOYEE' && pathname !== '/sell' && pathname !== '/my-sales') return go('/sell');
  if (role === 'SUPER_ADMIN' && !inAdmin) return go('/admin');
  if (role !== 'SUPER_ADMIN' && inAdmin) return go('/dashboard');
  return NextResponse.next();
}

export const config = {
  // Everything except the API routes, Next's own files and static assets
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
