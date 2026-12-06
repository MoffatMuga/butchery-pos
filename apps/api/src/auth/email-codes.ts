import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

export const CODE_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const RESEND_SECONDS = 60;

export const newCode = () => String(randomInt(100000, 1000000));

/** Only a hash is stored, tied to the person so one person's code never matches another's. */
export const hashCode = (userId: string, purpose: string, code: string) => createHash('sha256').update(`${userId}:${purpose}:${code}`).digest('hex');

export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}
