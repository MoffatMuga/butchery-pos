import { NextRequest, NextResponse } from 'next/server';
import { TOKEN_COOKIE, USER_COOKIE } from '@/lib/server';

function clear(res: NextResponse) {
  res.cookies.delete(TOKEN_COOKIE);
  res.cookies.delete(USER_COOKIE);
  return res;
}

// POST: the Sign out button. GET: used when the API says the login has expired.
export async function POST() {
  return clear(NextResponse.json({ ok: true }));
}

export async function GET(req: NextRequest) {
  return clear(NextResponse.redirect(new URL('/login', req.url)));
}
