import { normalizePhone } from './phone';

/** Someone signs in or asks for a reset with an email address or a phone number. This says which one it is. */
export function userWhere(identifier: string): { email: string } | { phone: string } {
  const v = (identifier ?? '').trim();
  return v.includes('@') ? { email: v.toLowerCase() } : { phone: normalizePhone(v) };
}

export const looksLikeEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());
