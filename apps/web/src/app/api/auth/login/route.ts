import { NextRequest, NextResponse } from 'next/server';
import { API_URL, COOKIE_MAX_AGE, TOKEN_COOKIE, USER_COOKIE, homeFor } from '@/lib/server';
import type { SessionUser } from '@/lib/types';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const identifier = String(body?.identifier ?? body?.phone ?? '').trim();
  if (!identifier || !body?.password) {
    return NextResponse.json({ message: 'Enter your email and password.' }, { status: 400 });
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password: String(body.password) }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json({ message: json?.message ?? 'Could not sign in.' }, { status: res.status });
  }

  const user = json.user as SessionUser;
  if (user.role === 'EMPLOYEE') {
    return NextResponse.json(
      { message: 'Cashier accounts use the mobile app. Sign in here with an owner or admin account.' },
      { status: 403 },
    );
  }

  const secure = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  // an owner part-way through signing up carries on where they stopped
  const redirect = user.role === 'OWNER' && !user.businessId ? '/signup' : homeFor(user.role);
  const out = NextResponse.json({ ok: true, redirect });
  const opts = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: COOKIE_MAX_AGE };
  out.cookies.set(TOKEN_COOKIE, json.accessToken, opts);
  out.cookies.set(USER_COOKIE, JSON.stringify(user), opts);
  return out;
}
