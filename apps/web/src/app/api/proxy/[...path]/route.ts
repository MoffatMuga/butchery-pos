import { NextRequest, NextResponse } from 'next/server';
import { API_URL, TOKEN_COOKIE } from '@/lib/server';

/**
 * The browser never sees the login token. Forms call /api/proxy/<api path>, and this adds the token
 * from the httpOnly cookie and forwards the request. The API still decides who may do what.
 */
async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ message: 'Please sign in again.' }, { status: 401 });

  const { path } = await ctx.params;
  const url = `${API_URL}/${path.map(encodeURIComponent).join('/')}${req.nextUrl.search}`;
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

  let res: Response;
  try {
    res = await fetch(url, {
      method: req.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? await req.text() : undefined,
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again.' }, { status: 502 });
  }

  const text = await res.text();
  return new NextResponse(text || null, {
    status: res.status,
    headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'application/json' },
  });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
