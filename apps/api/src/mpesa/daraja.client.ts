import { BadGatewayException } from '@nestjs/common';
import { stkPassword, stkTimestamp } from './mpesa.logic';

export interface DarajaCreds {
  env: 'SANDBOX' | 'PRODUCTION';
  type: 'PAYBILL' | 'TILL';
  shortcode: string;
  tillNumber?: string | null;
  passkey: string;
  consumerKey: string;
  consumerSecret: string;
}

const BASE = { SANDBOX: 'https://sandbox.safaricom.co.ke', PRODUCTION: 'https://api.safaricom.co.ke' } as const;

const tokenCache = new Map<string, { token: string; expiresAt: number }>();

async function json(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

async function getToken(c: DarajaCreds): Promise<string> {
  const key = `${c.env}:${c.consumerKey}`;
  const hit = tokenCache.get(key);
  if (hit && hit.expiresAt > Date.now() + 30_000) return hit.token;

  let res: Response;
  try {
    res = await fetch(`${BASE[c.env]}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: 'Basic ' + Buffer.from(`${c.consumerKey}:${c.consumerSecret}`).toString('base64') },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new BadGatewayException('Could not reach Safaricom. Try again in a moment.');
  }
  const body = await json(res);
  if (!res.ok || !body.access_token) {
    throw new BadGatewayException('Safaricom refused the consumer key and secret. Check them in M-Pesa settings.');
  }
  tokenCache.set(key, { token: body.access_token, expiresAt: Date.now() + (Number(body.expires_in) || 3000) * 1000 });
  return body.access_token;
}

/** Checks the consumer key and secret only; sends no money request. */
export async function testCredentials(c: DarajaCreds): Promise<void> {
  tokenCache.delete(`${c.env}:${c.consumerKey}`);
  await getToken(c);
}

export async function stkPush(
  c: DarajaCreds,
  req: { msisdn: string; amount: number; callbackUrl: string; accountRef: string; description: string },
): Promise<{ merchantRequestId: string; checkoutRequestId: string }> {
  const token = await getToken(c);
  const timestamp = stkTimestamp();
  const isTill = c.type === 'TILL';
  const body = {
    BusinessShortCode: c.shortcode,
    Password: stkPassword(c.shortcode, c.passkey, timestamp),
    Timestamp: timestamp,
    TransactionType: isTill ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline',
    Amount: req.amount,
    PartyA: req.msisdn,
    PartyB: isTill ? (c.tillNumber ?? c.shortcode) : c.shortcode,
    PhoneNumber: req.msisdn,
    CallBackURL: req.callbackUrl,
    AccountReference: req.accountRef.slice(0, 12),
    TransactionDesc: req.description.slice(0, 13),
  };

  let res: Response;
  try {
    res = await fetch(`${BASE[c.env]}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new BadGatewayException('Could not reach Safaricom. Try again in a moment.');
  }
  const out = await json(res);
  if (!res.ok || String(out.ResponseCode) !== '0') {
    throw new BadGatewayException(out.errorMessage || out.ResponseDescription || 'Safaricom did not accept the request.');
  }
  return { merchantRequestId: out.MerchantRequestID, checkoutRequestId: out.CheckoutRequestID };
}

/** null resultCode = Safaricom is still processing it */
export async function stkQuery(
  c: DarajaCreds,
  checkoutRequestId: string,
): Promise<{ resultCode: number | null; resultDesc: string }> {
  const token = await getToken(c);
  const timestamp = stkTimestamp();
  let res: Response;
  try {
    res = await fetch(`${BASE[c.env]}/mpesa/stkpushquery/v1/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: c.shortcode,
        Password: stkPassword(c.shortcode, c.passkey, timestamp),
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { resultCode: null, resultDesc: '' };
  }
  const out = await json(res);
  // While the customer is still deciding, Safaricom answers with an error instead of a result
  if (!res.ok || out.ResultCode === undefined) return { resultCode: null, resultDesc: '' };
  return { resultCode: Number(out.ResultCode), resultDesc: String(out.ResultDesc ?? '') };
}
