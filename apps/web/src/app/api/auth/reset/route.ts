import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/server';

/** Password reset by email: passes the request to the API. The API rate limits it, counting the visitor. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ message: 'Fill in the form and try again.' }, { status: 400 });
  try {
    const res = await fetch(`${API_URL}/auth/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': req.headers.get('x-forwarded-for') ?? '' },
      body: JSON.stringify({ identifier: String(body.identifier ?? body.phone ?? ''), code: String(body.code ?? ''), newPassword: String(body.newPassword ?? '') }),
      cache: 'no-store',
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const m = json?.message;
      return NextResponse.json({ message: Array.isArray(m) ? m.join(', ') : (m ?? 'Please try again in a moment.') }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }
}
