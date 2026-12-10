import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/server';

/** First step of signing in: does an account exist for this email or number? Says nothing else about it. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const identifier = String(body?.identifier ?? body?.phone ?? '').trim();
  if (!identifier) return NextResponse.json({ message: 'Enter your email.' }, { status: 400 });
  try {
    const res = await fetch(`${API_URL}/auth/check-phone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
      cache: 'no-store',
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return NextResponse.json({ message: json?.message ?? 'Please try again in a moment.' }, { status: res.status });
    return NextResponse.json({ exists: json?.exists === true });
  } catch {
    return NextResponse.json({ message: 'Cannot reach the server. Please try again in a moment.' }, { status: 502 });
  }
}
