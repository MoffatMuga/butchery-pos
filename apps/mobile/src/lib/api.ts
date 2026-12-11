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
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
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
  phone: string | null;
  role: 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
  businessId: string | null;
  businessName: string | null;
  emailVerified?: boolean;
  email?: string | null;
}

export type SubscriptionState = 'UNLIMITED' | 'TRIAL' | 'ACTIVE' | 'GRACE' | 'EXPIRED';

export interface Subscription {
  state: SubscriptionState;
  endsAt: string | null;
  daysLeft: number | null;
  lockedAt: string | null;
}

export interface LoginResponse {
  accessToken: string;
  user: ApiUser;
  subscription?: Subscription | null;
}

export interface RegisterInput {
  shopName: string;
  shopType: string;
  location: string;
  ownerName: string;
  /** to confirm the account and reset the password */
  email?: string;
  phone: string;
  password: string;
  acceptTerms: boolean;
}

export interface ShopInput {
  shopType: string;
  shopName: string;
  branchName?: string;
  location?: string;
  /** the shop's phone number, printed on receipts */
  phone: string;
}

export interface SupportContact {
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
}

export interface TicketView {
  id: string;
  category: string;
  subject: string;
  message: string;
  status: 'OPEN' | 'ANSWERED' | 'CLOSED';
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface BranchView {
  id: string;
  name: string;
  location: string | null;
  active: boolean;
  sales7d: number;
  count7d: number;
  people: number;
}

export interface PlanQuote {
  amount: number;
  days: number;
  branches: number;
}

export interface SubscriptionRequestView {
  id: string;
  period: 'MONTHLY' | 'YEARLY';
  amount: number;
  days: number;
  mpesaCode: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  note: string | null;
  createdAt: string;
}

export interface SubscriptionOverview {
  subscription: Subscription;
  /** false while on the free trial or after it ends: extra branches need a paid plan */
  canAddBranch?: boolean;
  /** same rule for cashiers */
  canAddStaff?: boolean;
  branches: number;
  monthly: PlanQuote;
  yearly: PlanQuote & { saves: number };
  payTo: string | null;
  requests: SubscriptionRequestView[];
}

export interface TeamMember {
  id: string;
  name: string;
  phone: string;
  role: 'OWNER' | 'EMPLOYEE' | 'SUPER_ADMIN';
  active: boolean;
  branchId?: string | null;
}

export interface ManagedProduct {
  id: string;
  name: string;
  pricePerKg: number;
  active: boolean;
  priceSet: boolean;
  /** the item's normal price, when pricePerKg is a branch price */
  defaultPrice?: number;
  branchPrice?: boolean;
}

export interface PullResponse {
  serverTime: string;
  business: { id: string; name: string; phone?: string | null; address?: string | null; receiptFooter?: string | null; tracksStock?: boolean; weighOnly?: boolean; sellByCount?: boolean; shopType?: string };
  subscription?: Subscription | null;
  products: { id: string; name: string; pricePerKg: number; active: boolean }[];
  stock: { productId: string; remainingKg: number }[];
  customers: { id: string; name: string; phone: string | null; owed: number }[];
  mpesa: { enabled: boolean };
  pesapal?: { enabled: boolean };
  /** the branch this phone is selling for */
  branch?: { id: string; name: string };
  /** owners: every active branch */
  branches?: { id: string; name: string }[];
}

export interface PushSale {
  id: string;
  receiptNo: string;
  paymentMethod: 'CASH' | 'MPESA_MANUAL' | 'MPESA' | 'CREDIT';
  paymentRef?: string;
  /** owners: the branch they were working in */
  branchId?: string;
  customerId?: string;
  mpesaPaymentId?: string;
  /** cash sales: what the customer handed over, in KES */
  cashGiven?: number;
  createdAt: string;
  deviceId: string;
  items: { productId: string; weightKg: number; pricePerKg: number; amount: number }[];
}

export interface PushCustomer {
  id: string;
  name: string;
  phone?: string;
}

export interface PushPayment {
  id: string;
  customerId: string;
  amount: number;
  method: 'CASH' | 'MPESA_MANUAL' | 'MPESA';
  ref?: string;
  createdAt: string;
}

export interface PushExpense {
  /** owners: the branch they were working in */
  branchId?: string;
  id: string;
  category: string;
  description?: string;
  amount: number;
  paidFromCash: boolean;
  productId?: string;
  kg?: number;
  createdAt: string;
}

export interface PushClose {
  id: string;
  date: string;
  openingFloat: number;
  countedCash: number;
  note?: string;
  createdAt: string;
}

export interface PushOutcome {
  accepted: string[];
  rejected: { id: string; reason: string }[];
}

export interface MpesaPaymentView {
  id: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  amount: number;
  receipt: string | null;
  message: string | null;
  /** Pesapal only: the payment page to show the customer */
  redirectUrl?: string | null;
}

export interface PushResponse {
  created: string[];
  duplicates: string[];
  rejected: { id: string; reason: string }[];
  customers?: PushOutcome;
  payments?: PushOutcome;
  expenses?: PushOutcome;
  closes?: PushOutcome;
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
  /** identifier = an email address (owners) or a phone number (cashiers) */
  login: (baseUrl: string, identifier: string, password: string) =>
    request<LoginResponse>(baseUrl, 'POST', '/auth/login', { body: { identifier, password } }),

  forgotPassword: (baseUrl: string, identifier: string) => request<{ ok: boolean }>(baseUrl, 'POST', '/auth/forgot', { body: { identifier } }),
  resetPassword: (baseUrl: string, identifier: string, code: string, newPassword: string) =>
    request<{ ok: boolean }>(baseUrl, 'POST', '/auth/reset', { body: { identifier, code, newPassword } }),
  /** Sign up, step 1: name, email, password. The server emails a code and signs the person in. */
  signup: (baseUrl: string, input: { ownerName: string; email: string; password: string; acceptTerms: boolean }) =>
    request<LoginResponse>(baseUrl, 'POST', '/auth/signup', { body: input, timeoutMs: 30000 }),
  /** Sign up, step 3: the shop itself */
  createShop: (baseUrl: string, token: string, input: ShopInput) =>
    request<LoginResponse>(baseUrl, 'POST', '/auth/shop', { token, body: input, timeoutMs: 30000 }),
  myEmail: (baseUrl: string, token: string) => request<{ email: string | null; emailVerified: boolean }>(baseUrl, 'GET', '/auth/me', { token }),
  sendEmailCode: (baseUrl: string, token: string, email?: string) =>
    request<{ ok: boolean; email?: string; alreadyConfirmed?: boolean }>(baseUrl, 'POST', '/auth/email/send-code', { token, body: email ? { email } : {} }),
  verifyEmail: (baseUrl: string, token: string, code: string) => request<{ ok: boolean }>(baseUrl, 'POST', '/auth/email/verify', { token, body: { code } }),
  /** First step of signing in: is there an account for this email or number? */
  checkAccount: (baseUrl: string, identifier: string) => request<{ exists: boolean }>(baseUrl, 'POST', '/auth/check-phone', { body: { identifier } }),

  // ---- help ----
  supportContact: (baseUrl: string, token: string) => request<SupportContact>(baseUrl, 'GET', '/support/contact', { token }),
  tickets: (baseUrl: string, token: string) => request<TicketView[]>(baseUrl, 'GET', '/support/tickets', { token }),
  createTicket: (baseUrl: string, token: string, body: { category: string; subject: string; message: string }) =>
    request<TicketView>(baseUrl, 'POST', '/support/tickets', { token, body }),

  register: (baseUrl: string, input: RegisterInput) =>
    request<LoginResponse>(baseUrl, 'POST', '/auth/register', { body: input, timeoutMs: 30000 }),

  changePassword: (baseUrl: string, token: string, currentPassword: string, newPassword: string) =>
    request<{ ok: true }>(baseUrl, 'POST', '/auth/change-password', { token, body: { currentPassword, newPassword } }),

  deleteAccount: (baseUrl: string, token: string, password: string) =>
    request<{ ok: true }>(baseUrl, 'POST', '/auth/delete-account', { token, body: { password }, timeoutMs: 90000 }),

  // ---- the owner's shop management (needs internet) ----
  statement: (baseUrl: string, token: string, from: string, to: string, branchId?: string | null) =>
    request<{ filename: string; base64: string }>(baseUrl, 'GET', `/reports/statement?from=${from}&to=${to}&encoding=base64${branchId ? `&branchId=${branchId}` : ''}`, { token, timeoutMs: 60000 }),
  branches: (baseUrl: string, token: string) => request<BranchView[]>(baseUrl, 'GET', '/branches', { token }),
  addBranch: (baseUrl: string, token: string, body: { name: string; location?: string }) => request<BranchView>(baseUrl, 'POST', '/branches', { token, body }),
  updateBranch: (baseUrl: string, token: string, id: string, body: { name?: string; location?: string; active?: boolean }) =>
    request<BranchView>(baseUrl, 'PATCH', `/branches/${id}`, { token, body }),
  subscriptionOverview: (baseUrl: string, token: string) => request<SubscriptionOverview>(baseUrl, 'GET', '/subscription', { token }),
  requestSubscription: (baseUrl: string, token: string, body: { period: 'MONTHLY' | 'YEARLY'; mpesaCode: string }) =>
    request<{ id: string; status: string; amount: number }>(baseUrl, 'POST', '/subscription/requests', { token, body }),
  team: (baseUrl: string, token: string) => request<TeamMember[]>(baseUrl, 'GET', '/users', { token }),
  addCashier: (baseUrl: string, token: string, body: { name: string; phone: string; password: string; branchId?: string }) =>
    request<TeamMember>(baseUrl, 'POST', '/users', { token, body }),
  updateCashier: (baseUrl: string, token: string, id: string, body: { active?: boolean; password?: string; branchId?: string }) =>
    request<TeamMember>(baseUrl, 'PATCH', `/users/${id}`, { token, body }),

  products: (baseUrl: string, token: string, branchId?: string | null) =>
    request<ManagedProduct[]>(baseUrl, 'GET', `/products?includeInactive=true${branchId ? `&branchId=${branchId}` : ''}`, { token }),
  setBranchPrice: (baseUrl: string, token: string, id: string, branchId: string, pricePerKg: number) =>
    request<unknown>(baseUrl, 'PUT', `/products/${id}/branch-price`, { token, body: { branchId, pricePerKg } }),
  clearBranchPrice: (baseUrl: string, token: string, id: string, branchId: string) =>
    request<unknown>(baseUrl, 'DELETE', `/products/${id}/branch-price?branchId=${branchId}`, { token }),
  addProduct: (baseUrl: string, token: string, body: { name: string; pricePerKg: number }) =>
    request<ManagedProduct>(baseUrl, 'POST', '/products', { token, body }),
  deleteProduct: (baseUrl: string, token: string, id: string) => request<{ ok: true }>(baseUrl, 'DELETE', `/products/${id}`, { token }),
  updateProduct: (baseUrl: string, token: string, id: string, body: { pricePerKg?: number; active?: boolean }) =>
    request<ManagedProduct>(baseUrl, 'PATCH', `/products/${id}`, { token, body }),

  /** Owner: add stock (RESTOCK / OPENING) or take spoilt goods off (WASTAGE). `kg` is always positive. */
  addStockMovement: (baseUrl: string, token: string, body: { productId: string; type: 'RESTOCK' | 'WASTAGE' | 'OPENING'; kg: number; note?: string; branchId?: string }) =>
    request<unknown>(baseUrl, 'POST', '/stock/movements', { token, body }),
  /** Owner: say what is physically on the shelf; the server records the difference. */
  countStock: (baseUrl: string, token: string, body: { productId: string; countedKg: number; note?: string; branchId?: string }) =>
    request<unknown>(baseUrl, 'POST', '/stock/count', { token, body }),

  registerDevice: (baseUrl: string, token: string, deviceId: string, name: string) =>
    request<{ deviceId: string; code: string; name: string }>(baseUrl, 'POST', '/devices/register', {
      token,
      body: { deviceId, name },
    }),

  /** Owner only: sales per day for their own business, from the server */
  dailyStats: (baseUrl: string, token: string, days: number, branchId?: string | null) =>
    request<DailyStatsResponse>(baseUrl, 'GET', `/stats/daily?days=${days}${branchId ? `&branchId=${branchId}` : ''}`, { token }),

  pull: (baseUrl: string, token: string, branchId?: string | null) =>
    request<PullResponse>(baseUrl, 'GET', `/sync/pull${branchId ? `?branchId=${branchId}` : ''}`, { token }),

  push: (
    baseUrl: string,
    token: string,
    deviceId: string,
    data: { sales: PushSale[]; customers?: PushCustomer[]; payments?: PushPayment[]; expenses?: PushExpense[]; closes?: PushClose[] },
  ) =>
    request<PushResponse>(baseUrl, 'POST', '/sync/push', {
      token,
      body: { deviceId, ...data },
      timeoutMs: 30000,
    }),

  /** Ask the customer to pay by M-Pesa (they get a PIN prompt on their phone) */
  mpesaRequest: (baseUrl: string, token: string, body: { id: string; phone: string; amount: number }) =>
    request<MpesaPaymentView>(baseUrl, 'POST', '/mpesa/stk', { token, body }),

  mpesaStatus: (baseUrl: string, token: string, id: string) =>
    request<MpesaPaymentView>(baseUrl, 'GET', `/mpesa/payments/${id}`, { token }),

  /** Pesapal: make the order and get the payment page (the customer's number is pre-filled there) */
  pesapalPay: (baseUrl: string, token: string, body: { id: string; phone: string; amount: number }) =>
    request<MpesaPaymentView>(baseUrl, 'POST', '/pesapal/pay', { token, body }),

  pesapalStatus: (baseUrl: string, token: string, id: string) =>
    request<MpesaPaymentView>(baseUrl, 'GET', `/pesapal/payments/${id}`, { token }),
};
