// Shapes returned by the API (apps/api). Money is in KES as plain numbers, weight in kg.

export type Role = 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
export type BusinessStatus = 'ACTIVE' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  name: string;
  phone: string | null;
  role: Role;
  businessId: string | null;
  businessName: string | null;
  emailVerified?: boolean;
  email?: string | null;
}

export interface DayRow {
  date: string; // YYYY-MM-DD
  revenue: number;
  salesCount: number;
  soldKg: number;
  expenses: number;
  profit: number;
}

export interface StatsTotals {
  revenue: number;
  salesCount: number;
  soldKg: number;
  expenses: number;
  profit: number;
  averageSale: number;
  bestDay: DayRow | null;
}

export interface DailyStats {
  business: { id: string; name: string; status: BusinessStatus } | null;
  days: number;
  from: string;
  to: string;
  totals: StatsTotals;
  daily: DayRow[];
  topProducts: { productId: string; name: string; businessName: string | null; soldKg: number; revenue: number }[];
  byBusiness: { businessId: string; name: string; status: BusinessStatus; revenue: number; salesCount: number }[];
}

export interface OverviewRow {
  id: string;
  name: string;
  status: BusinessStatus;
  createdAt: string;
  owner: { name: string; phone: string } | null;
  userCount: number;
  productCount: number;
  todayRevenue: number;
  todaySales: number;
  last30Revenue: number;
  last30Sales: number;
  lastSaleAt: string | null;
}

export interface Overview {
  businesses: { total: number; active: number; suspended: number };
  today: { revenue: number; salesCount: number };
  last30: { revenue: number; salesCount: number };
  rows: OverviewRow[];
}

export interface SubscriptionStats {
  shops: {
    total: number;
    active: number;
    paying: number;
    freePlan: number;
    trial: number;
    grace: number;
    expired: number;
    notActive: number;
    activePercent: number;
  };
  revenue: { total: number; thisMonth: number; months: { month: string; revenue: number }[] };
  recent: { id: string; businessId: string; businessName: string; amount: number; days: number; method: string | null; reference: string | null; createdAt: string }[];
}

export interface BusinessUser {
  id: string;
  name: string;
  phone: string;
  role: Role;
  active: boolean;
}

export interface BusinessDetail {
  id: string;
  name: string;
  status: BusinessStatus;
  createdAt: string;
  trialEndsAt: string | null;
  paidUntil: string | null;
  _count: { users: number; products: number; sales: number };
  users: BusinessUser[];
}

export interface Product {
  id: string;
  name: string;
  pricePerKg: number;
  active: boolean;
  priceSet?: boolean;
  defaultPrice?: number;
  branchPrice?: boolean;
}

export interface StockRow {
  productId: string;
  name: string;
  pricePerKg: number;
  active: boolean;
  remainingKg: number;
}

export type MovementType = 'OPENING' | 'RESTOCK' | 'SALE' | 'WASTAGE' | 'ADJUSTMENT';

export interface Movement {
  id: string;
  type: MovementType;
  kg: number;
  note: string | null;
  createdAt: string;
  product: { name: string };
  createdBy: { name: string } | null;
}

export interface TeamUser {
  id: string;
  name: string;
  phone: string;
  role: Role;
  active: boolean;
  branchId?: string | null;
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
  /** same rule for extra branches and cashiers: paid plans only */
  canAddStaff?: boolean;
  /** false while on the free trial or after it ends: extra branches need a paid plan */
  canAddBranch?: boolean;
  branches: number;
  monthly: PlanQuote;
  yearly: PlanQuote & { saves: number };
  payTo: string | null;
  requests: SubscriptionRequestView[];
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

export interface AdminTicket extends TicketView {
  businessName: string;
  businessPhone: string | null;
  ownerName: string;
  ownerEmail: string | null;
}

export interface SupportContact {
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
}

export interface PendingRequest {
  id: string;
  businessId: string;
  businessName: string;
  location: string | null;
  period: 'MONTHLY' | 'YEARLY';
  branches: number;
  amount: number;
  days: number;
  mpesaCode: string;
  createdAt: string;
}

export interface SaleListItem {
  id: string;
  receiptNo: string;
  total: number;
  paymentMethod: 'CASH' | 'MPESA_MANUAL' | 'MPESA' | 'CREDIT';
  paymentRef: string | null;
  mpesaPaymentId: string | null; // set when the money was confirmed by an M-Pesa STK push
  customer: { id: string; name: string } | null;
  createdAt: string;
  items: { id: string; productName: string; weightKg: number; pricePerKg: number; amount: number }[];
  cashier: { name: string };
  device: { code: string } | null;
}

export interface DaySummary {
  date: string;
  totals: { revenue: number; salesCount: number; soldKg: number; unaccountedKg: number; expenses: number; profit: number };
  products: {
    productId: string;
    name: string;
    active: boolean;
    pricePerKg: number;
    startKg: number;
    addedKg: number;
    soldKg: number;
    wastageKg: number;
    adjustmentKg: number;
    closingKg: number;
    revenue: number;
  }[];
  byCashier: { cashierId: string; name: string; salesCount: number; revenue: number }[];
  byPayment: { paymentMethod: string; salesCount: number; revenue: number }[];
  expenses: Expense[];
  closes: DayClose[];
  alerts: { type: string; productId: string; name: string; kg: number; message: string }[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  createdAt: string;
  creditTotal: number;
  paidTotal: number;
  owed: number;
  lastActivityAt: string | null;
}

export interface CustomerStatement {
  customer: { id: string; name: string; phone: string | null; createdAt: string };
  owed: number;
  entries: { type: 'SALE' | 'PAYMENT'; id: string; at: string; amount: number; label: string; detail: string; balance: number }[];
}

export interface MpesaConfigView {
  mode: 'mock' | 'live';
  stkEnabled: boolean;
  configured: boolean;
  type: 'PAYBILL' | 'TILL' | null;
  shortcode: string | null;
  tillNumber: string | null;
  env: 'SANDBOX' | 'PRODUCTION' | null;
  hasSecrets: boolean;
  callbackReady: boolean;
}

export interface PesapalConfigView {
  configured: boolean;
  env: 'SANDBOX' | 'PRODUCTION' | null;
  hasSecrets: boolean;
  serverReady: boolean;
}

export type ExpenseCategory = 'STOCK_PURCHASE' | 'TRANSPORT' | 'RENT' | 'SALARY' | 'ELECTRICITY' | 'PACKAGING' | 'LICENSES' | 'REPAIRS' | 'OTHER';

export const EXPENSE_LABEL: Record<ExpenseCategory, string> = {
  STOCK_PURCHASE: 'Meat / stock bought',
  TRANSPORT: 'Transport',
  RENT: 'Rent',
  SALARY: 'Salaries',
  ELECTRICITY: 'Electricity and water',
  PACKAGING: 'Packaging',
  LICENSES: 'Licences',
  REPAIRS: 'Repairs',
  OTHER: 'Other',
};

export interface Expense {
  id: string;
  category: ExpenseCategory;
  description: string | null;
  amount: number;
  paidFromCash: boolean;
  kg: number | null;
  createdAt: string;
  createdBy: { name: string };
  product: { name: string } | null;
}

export interface DayClose {
  id: string;
  date: string;
  openingFloat: number;
  countedCash: number;
  cashSales: number;
  cashPayments: number;
  cashExpenses: number;
  expectedCash: number;
  difference: number;
  mpesaSales: number;
  creditSales: number;
  note: string | null;
  createdAt: string;
  cashier: { name: string };
}

export interface ShopDetails {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  receiptFooter: string | null;
}

export type SubscriptionState = 'UNLIMITED' | 'TRIAL' | 'ACTIVE' | 'GRACE' | 'EXPIRED';

export interface Subscription {
  state: SubscriptionState;
  endsAt: string | null;
  daysLeft: number | null;
  lockedAt: string | null;
}

export const SHOP_TYPES = [
  { value: 'BUTCHERY', label: 'Butchery', emoji: '🥩' },
  { value: 'FISH', label: 'Fish', emoji: '🐟' },
  { value: 'CEREALS', label: 'Cereals and dry goods', emoji: '🌾' },
  { value: 'GROCERY', label: 'Fruits and vegetables', emoji: '🥬' },
  { value: 'LAUNDRY', label: 'Laundry', emoji: '🧺' },
  { value: 'GAS', label: 'Gas refilling', emoji: '🔥' },
  { value: 'OTHER', label: 'Something else', emoji: '🛒' },
] as const;
