/** Thin wrapper over Pesapal API 3.0 (JSON). Each business uses its own consumer key and secret. */

export type PesapalEnv = 'SANDBOX' | 'PRODUCTION';

export interface PesapalCreds {
  env: PesapalEnv;
  consumerKey: string;
  consumerSecret: string;
}

export const PESAPAL_BASE: Record<PesapalEnv, string> = {
  SANDBOX: 'https://cybqa.pesapal.com/pesapalv3',
  PRODUCTION: 'https://pay.pesapal.com/v3',
};

/** Pesapal statuses: 0 invalid, 1 completed, 2 failed, 3 reversed */
export type PesapalOutcome = 'PENDING' | 'SUCCESS' | 'FAILED';

export function outcomeOf(statusCode: number | null | undefined): PesapalOutcome {
  if (statusCode === 1) return 'SUCCESS';
  if (statusCode === 2 || statusCode === 3) return 'FAILED';
  return 'PENDING';
}

interface TokenEntry {
  token: string;
  expires: number;
}
const tokens = new Map<string, TokenEntry>();

async function http<T>(creds: PesapalCreds, method: 'GET' | 'POST', path: string, opts: { token?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(PESAPAL_BASE[creds.env] + path, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Pesapal answered with an unexpected reply (HTTP ${res.status}).`);
  }
  const err = json.error as { message?: string; code?: string } | null | undefined;
  if (!res.ok || (err && (err.message || err.code))) {
    throw new Error(err?.message || (json.message as string) || `Pesapal error (HTTP ${res.status}).`);
  }
  return json as T;
}

/** A bearer token lasts under 5 minutes. We keep one for 4. Keyed by the key so another shop never shares it. */
export async function getToken(creds: PesapalCreds): Promise<string> {
  const k = `${creds.env}:${creds.consumerKey}`;
  const hit = tokens.get(k);
  if (hit && hit.expires > Date.now()) return hit.token;
  const out = await http<{ token?: string }>(creds, 'POST', '/api/Auth/RequestToken', {
    body: { consumer_key: creds.consumerKey, consumer_secret: creds.consumerSecret },
  });
  if (!out.token) throw new Error('Pesapal did not accept the consumer key and secret.');
  tokens.set(k, { token: out.token, expires: Date.now() + 4 * 60_000 });
  return out.token;
}

export async function testCredentials(creds: PesapalCreds): Promise<void> {
  tokens.delete(`${creds.env}:${creds.consumerKey}`);
  await getToken(creds);
}

/** Tells Pesapal where to send payment notifications. Returns the id to quote on every order. */
export async function registerIpn(creds: PesapalCreds, url: string): Promise<string> {
  const token = await getToken(creds);
  const out = await http<{ ipn_id?: string }>(creds, 'POST', '/api/URLSetup/RegisterIPN', {
    token,
    body: { url, ipn_notification_type: 'GET' },
  });
  if (!out.ipn_id) throw new Error('Pesapal did not return a notification id.');
  return out.ipn_id;
}

export interface SubmitOrder {
  id: string;
  amount: number;
  description: string;
  callbackUrl: string;
  notificationId: string;
  phone: string; // 2547XXXXXXXX
}

export async function submitOrder(creds: PesapalCreds, o: SubmitOrder): Promise<{ orderTrackingId: string; redirectUrl: string }> {
  const token = await getToken(creds);
  const out = await http<{ order_tracking_id?: string; redirect_url?: string }>(creds, 'POST', '/api/Transactions/SubmitOrderRequest', {
    token,
    body: {
      id: o.id,
      currency: 'KES',
      amount: o.amount,
      description: o.description.slice(0, 100),
      callback_url: o.callbackUrl,
      notification_id: o.notificationId,
      billing_address: { phone_number: o.phone, country_code: 'KE', first_name: 'Customer' },
    },
  });
  if (!out.order_tracking_id || !out.redirect_url) throw new Error('Pesapal did not return a payment page.');
  return { orderTrackingId: out.order_tracking_id, redirectUrl: out.redirect_url };
}

export interface PesapalStatus {
  outcome: PesapalOutcome;
  statusCode: number | null;
  confirmationCode: string | null;
  description: string | null;
  paymentMethod: string | null;
  amount: number | null;
}

export async function getStatus(creds: PesapalCreds, orderTrackingId: string): Promise<PesapalStatus> {
  const token = await getToken(creds);
  const out = await http<{
    status_code?: number;
    confirmation_code?: string;
    payment_status_description?: string;
    payment_method?: string;
    amount?: number;
  }>(creds, 'GET', `/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`, { token });
  const code = typeof out.status_code === 'number' ? out.status_code : null;
  return {
    outcome: outcomeOf(code),
    statusCode: code,
    confirmationCode: out.confirmation_code || null,
    description: out.payment_status_description || null,
    paymentMethod: out.payment_method || null,
    amount: typeof out.amount === 'number' ? out.amount : null,
  };
}
