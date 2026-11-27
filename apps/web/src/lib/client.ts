'use client';

/**
 * Calls the API through our own server (/api/proxy), which adds the login token.
 * Resolves with the JSON body, or throws an Error whose message is safe to show to the person.
 */
export async function call<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/proxy/${path.replace(/^\//, '')}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }

  if (res.status === 401) {
    window.location.href = '/api/auth/logout';
    throw new Error('Your session has expired. Please sign in again.');
  }
  if (!res.ok) {
    const m = (json as { message?: string | string[] } | null)?.message;
    throw new Error(Array.isArray(m) ? m.join(', ') : (m ?? `Something went wrong (${res.status}).`));
  }
  return json as T;
}

/** A readable temporary password: no look-alike characters (0/O, 1/l/I) */
export function generatePassword(length = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
