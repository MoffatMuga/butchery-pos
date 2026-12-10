import { NextRequest, NextResponse } from 'next/server';
import { API_URL, COOKIE_MAX_AGE, TOKEN_COOKIE, USER_COOKIE } from '@/lib/server';
import type { SessionUser } from '@/lib/types';

/** Sign up, step 2: check the emailed code, then remember in the login cookie that the email is confirmed. */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  const rawUser = req.cookies.get(USER_COOKIE)?.value;
  if (!token || !rawUser) return NextResponse.json({ message: 'Please sign in again.' }, { status: 401 });
  const body = await req.json().catch(() => null);

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/email/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code: String(body?.code ?? '') }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const m = json?.message;
    return NextResponse.json({ message: Array.isArray(m) ? m.join(', ') : (m ?? 'That code did not work.') }, { status: res.status });
  }

  let user: SessionUser;
  try {
    user = { ...(JSON.parse(rawUser) as SessionUser), emailVerified: true };
  } catch {
    return NextResponse.json({ message: 'Please sign in again.' }, { status: 401 });
  }
  const secure = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const out = NextResponse.json({ ok: true });
  out.cookies.set(USER_COOKIE, JSON.stringify(user), { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: COOKIE_MAX_AGE });
  return out;
}
