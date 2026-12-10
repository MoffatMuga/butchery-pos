import { NextRequest, NextResponse } from 'next/server';
import { API_URL, COOKIE_MAX_AGE, TOKEN_COOKIE, USER_COOKIE, homeFor } from '@/lib/server';
import type { SessionUser } from '@/lib/types';

/** Sign up, step 3: create the shop. The API answers with a fresh login that includes the shop. */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ message: 'Please sign in again.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ message: 'Fill in the form and try again.' }, { status: 400 });

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/shop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        shopType: String(body.shopType ?? ''),
        shopName: String(body.shopName ?? ''),
        branchName: String(body.branchName ?? '').trim() || undefined,
        location: String(body.location ?? '').trim() || undefined,
        phone: String(body.phone ?? ''),
      }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const m = json?.message;
    return NextResponse.json({ message: Array.isArray(m) ? m.join(', ') : (m ?? 'Could not create the shop.') }, { status: res.status });
  }

  const user = json.user as SessionUser;
  const secure = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const out = NextResponse.json({ ok: true, redirect: homeFor(user.role) });
  const opts = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: COOKIE_MAX_AGE };
  out.cookies.set(TOKEN_COOKIE, json.accessToken, opts);
  out.cookies.set(USER_COOKIE, JSON.stringify(user), opts);
  return out;
}
