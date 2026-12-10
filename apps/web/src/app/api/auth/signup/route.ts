import { NextRequest, NextResponse } from 'next/server';
import { API_URL, COOKIE_MAX_AGE, TOKEN_COOKIE, USER_COOKIE } from '@/lib/server';
import type { SessionUser } from '@/lib/types';

/** Sign up, step 1: name, email and password. The API emails a code and we keep the person signed in to finish the next steps. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ message: 'Fill in the form and try again.' }, { status: 400 });

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': req.headers.get('x-forwarded-for') ?? '' },
      body: JSON.stringify({
        ownerName: String(body.ownerName ?? ''),
        email: String(body.email ?? '').trim(),
        password: String(body.password ?? ''),
        acceptTerms: body.acceptTerms === true,
      }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const m = json?.message;
    return NextResponse.json({ message: Array.isArray(m) ? m.join(', ') : (m ?? 'Could not create the account.') }, { status: res.status });
  }

  const user = json.user as SessionUser;
  const secure = req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
  const out = NextResponse.json({ ok: true, email: user.email ?? null });
  const opts = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: COOKIE_MAX_AGE };
  out.cookies.set(TOKEN_COOKIE, json.accessToken, opts);
  out.cookies.set(USER_COOKIE, JSON.stringify(user), opts);
  return out;
}
