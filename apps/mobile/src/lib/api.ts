export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached at all */
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
  get isNetwork() {
    return this.status === 0;
  }
  get isAuth() {
    return this.status === 401;
  }
}

export function normalizeBaseUrl(input: string): string {
  let url = input.trim().replace(/\/+$/, '');
  if (url && !/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

async function request<T>(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  opts: { token?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);
  let res: Response;
  try {
    res = await fetch(baseUrl + path, {
      method,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check the internet and the server address.');
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) {
    const msg = Array.isArray(json?.message) ? json.message.join(', ') : json?.message;
    throw new ApiError(res.status, msg ?? `Server error (${res.status})`);
  }
  return json as T;
}

// ---- Shapes the API returns -------------------------------------------------

export interface ApiUser {
  id: string;
  name: string;
  phone: string;
  role: 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
  businessId: string | null;
  businessName: string | null;
}

export interface LoginResponse {
  accessToken: string;
  user: ApiUser;
}

export interface PullResponse {
  serverTime: string;
  business: { id: string; name: string };
  products: { id: string; name: string; pricePerKg: number; active: boolean }[];
  stock: { productId: string; remainingKg: number }[];
}

export interface PushSale {
  id: string;
  receiptNo: string;
  paymentMethod: 'CASH' | 'MPESA_MANUAL';
  paymentRef?: string;
  createdAt: string;
  deviceId: string;
  items: { productId: string; weightKg: number; pricePerKg: number }[];
}

export interface PushResponse {
  created: string[];
  duplicates: string[];
  rejected: { id: string; reason: string }[];
  serverTime: string;
}

export interface DailyRow {
  date: string; // YYYY-MM-DD, shop-local day
  revenue: number; // KES
  salesCount: number;
  soldKg: number;
}

export interface DailyStatsResponse {
  days: number;
  from: string;
  to: string;
  totals: { revenue: number; salesCount: number; soldKg: number; averageSale: number; bestDay: DailyRow | null };
  daily: DailyRow[];
  topProducts: { productId: string; name: string; soldKg: number; revenue: number }[];
}

export const api = {
  login: (baseUrl: string, phone: string, password: string) =>
    request<LoginResponse>(baseUrl, 'POST', '/auth/login', { body: { phone, password } }),

  registerDevice: (baseUrl: string, token: string, deviceId: string, name: string) =>
    request<{ deviceId: string; code: string; name: string }>(baseUrl, 'POST', '/devices/register', {
      token,
      body: { deviceId, name },
    }),

  /** Owner only: sales per day for their own business, from the server */
  dailyStats: (baseUrl: string, token: string, days: number) =>
    request<DailyStatsResponse>(baseUrl, 'GET', `/stats/daily?days=${days}`, { token }),

  pull: (baseUrl: string, token: string) => request<PullResponse>(baseUrl, 'GET', '/sync/pull', { token }),

  push: (baseUrl: string, token: string, deviceId: string, sales: PushSale[]) =>
    request<PushResponse>(baseUrl, 'POST', '/sync/push', {
      token,
      body: { deviceId, sales },
      timeoutMs: 30000,
    }),
};
