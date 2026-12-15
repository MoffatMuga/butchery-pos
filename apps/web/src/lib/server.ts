// Server-only helpers: they read the login cookie and call the API. Never import this from a client component.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Role, SessionUser } from './types';

export const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
export const TZ_OFFSET = Number(process.env.BUSINESS_TZ_OFFSET_MINUTES ?? 180);

export const TOKEN_COOKIE = 'bp_token';
export const USER_COOKIE = 'bp_user';
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, same as the API token

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function getSession(): Promise<{ token: string; user: SessionUser } | null> {
  const jar = await cookies();
  const token = jar.get(TOKEN_COOKIE)?.value;
  const raw = jar.get(USER_COOKIE)?.value;
  if (!token || !raw) return null;
  try {
    return { token, user: JSON.parse(raw) as SessionUser };
  } catch {
    return null;
  }
}

/** Where each kind of person lands after logging in */
export const homeFor = (role: Role) => (role === 'SUPER_ADMIN' ? '/admin' : role === 'EMPLOYEE' ? '/sell' : '/dashboard');

/** Use at the top of a layout or page to make sure the right kind of person is looking at it. */
export async function requireRole(role: Role) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.user.role !== role) redirect(homeFor(session.user.role));
  return session;
}

/** Calls the API as the logged-in person. Throws ApiError for anything but success. */
export async function api<T>(path: string): Promise<T> {
  const session = await getSession();
  if (!session) redirect('/login');

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      headers: { Authorization: `Bearer ${session.token}` },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_URL}. Is it running?`);
  }

  // Token expired or the account was switched off: clear the cookies and go to the login page
  if (res.status === 401) redirect('/api/auth/logout');

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const m = (json as { message?: string | string[] } | null)?.message;
    throw new ApiError(res.status, Array.isArray(m) ? m.join(', ') : (m ?? `API error ${res.status}`));
  }
  return json as T;
}

/** Like api(), but turns a failure into a message to show on the page instead of crashing it. */
export async function apiSafe<T>(path: string): Promise<{ data: T; error: null } | { data: null; error: string }> {
  try {
    return { data: await api<T>(path), error: null };
  } catch (e) {
    if (e instanceof ApiError) return { data: null, error: e.message };
    throw e; // redirects and real bugs must keep going
  }
}

/** Laundry shops do not track stock. True for everyone else, and when the profile cannot be read. */
export async function getTracksStock(): Promise<boolean> {
  const me = await apiSafe<{ tracksStock?: boolean }>('/auth/me');
  return me.error === null ? me.data.tracksStock !== false : true;
}

/** Gas shops sell whole cylinders: quantities are counts and prices are per cylinder. */
export async function getSellByCount(): Promise<boolean> {
  const me = await apiSafe<{ sellByCount?: boolean }>('/auth/me');
  return me.error === null ? me.data.sellByCount === true : false;
}

export const BRANCH_COOKIE = 'bp_branch';

/** The branch the owner picked at the top of the page. Empty means all branches. */
export async function getBranchSel(): Promise<string> {
  const jar = await cookies();
  const v = jar.get(BRANCH_COOKIE)?.value ?? '';
  return /^[0-9a-f-]{36}$/i.test(v) ? v : '';
}

/** Adds the picked branch to an API path. */
export async function withBranch(path: string): Promise<string> {
  const id = await getBranchSel();
  if (!id) return path;
  return path + (path.includes('?') ? '&' : '?') + 'branchId=' + id;
}
