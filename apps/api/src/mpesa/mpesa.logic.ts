import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** "0712 345 678", "+254712345678", "254712345678" -> "254712345678". null when it is not a Safaricom-style number. */
export function normalizeMsisdn(input: string): string | null {
  const digits = String(input ?? '').replace(/[\s\-()]/g, '').replace(/^\+/, '');
  let n: string;
  if (/^0[17]\d{8}$/.test(digits)) n = '254' + digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) n = '254' + digits;
  else if (/^254[17]\d{8}$/.test(digits)) n = digits;
  else return null;
  return n;
}

/** Daraja timestamp: YYYYMMDDHHmmss in Nairobi time */
export function stkTimestamp(now: Date = new Date()): string {
  const d = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
}

export function stkPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
}

/** STK pushes are whole shillings, at least 1 */
export function stkAmount(total: number): number {
  return Math.max(1, Math.round(total));
}

export interface ParsedCallback {
  checkoutRequestId: string;
  merchantRequestId?: string;
  resultCode: number;
  resultDesc: string;
  receipt?: string;
  amount?: number;
  phone?: string;
}

/** Reads Safaricom's STK callback body. Returns null when it is not shaped like one. */
export function parseCallback(body: unknown): ParsedCallback | null {
  const cb = (body as { Body?: { stkCallback?: Record<string, unknown> } } | null)?.Body?.stkCallback;
  if (!cb || typeof cb.CheckoutRequestID !== 'string') return null;
  const items = ((cb.CallbackMetadata as { Item?: { Name: string; Value?: unknown }[] } | undefined)?.Item ?? []) as {
    Name: string;
    Value?: unknown;
  }[];
  const meta = (name: string) => items.find((i) => i.Name === name)?.Value;
  const receipt = meta('MpesaReceiptNumber');
  const amount = meta('Amount');
  const phone = meta('PhoneNumber');
  return {
    checkoutRequestId: cb.CheckoutRequestID,
    merchantRequestId: typeof cb.MerchantRequestID === 'string' ? cb.MerchantRequestID : undefined,
    resultCode: Number(cb.ResultCode),
    resultDesc: String(cb.ResultDesc ?? ''),
    receipt: typeof receipt === 'string' ? receipt : undefined,
    amount: amount !== undefined ? Number(amount) : undefined,
    phone: phone !== undefined ? String(phone) : undefined,
  };
}

/** Friendlier text for the common Safaricom failure codes */
export function friendlyResult(code: number, desc: string): string {
  switch (code) {
    case 1:
      return 'The customer has insufficient M-Pesa balance.';
    case 1032:
      return 'The customer cancelled the request.';
    case 1037:
      return 'The customer did not respond in time.';
    case 2001:
      return 'The customer entered the wrong PIN.';
    default:
      return desc || 'The payment did not go through.';
  }
}

// ---- encryption of the secrets each business gives us (AES-256-GCM) -----------

function keyFrom(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}

export function encryptSecret(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), enc.toString('base64')].join(':');
}

export function decryptSecret(stored: string, secret: string): string {
  const [v, iv, tag, data] = stored.split(':');
  if (v !== 'v1' || !iv || !tag || !data) throw new Error('Unreadable secret');
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
