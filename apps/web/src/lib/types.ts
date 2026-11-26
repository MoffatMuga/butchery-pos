// Shapes returned by the API (apps/api). Money is in KES as plain numbers, weight in kg.

export type Role = 'SUPER_ADMIN' | 'OWNER' | 'EMPLOYEE';
export type BusinessStatus = 'ACTIVE' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  name: string;
  phone: string;
  role: Role;
  businessId: string | null;
  businessName: string | null;
}

export interface DayRow {
  date: string; // YYYY-MM-DD
  revenue: number;
  salesCount: number;
  soldKg: number;
}

export interface StatsTotals {
  revenue: number;
  salesCount: number;
  soldKg: number;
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
  _count: { users: number; products: number; sales: number };
  users: BusinessUser[];
}

export interface Product {
  id: string;
  name: string;
  pricePerKg: number;
  active: boolean;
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
  createdAt: string;
}

export interface SaleListItem {
  id: string;
  receiptNo: string;
  total: number;
  paymentMethod: 'CASH' | 'MPESA_MANUAL' | 'MPESA';
  paymentRef: string | null;
  createdAt: string;
  items: { id: string; productName: string; weightKg: number; pricePerKg: number; amount: number }[];
  cashier: { name: string };
  device: { code: string } | null;
}

export interface DaySummary {
  date: string;
  totals: { revenue: number; salesCount: number; soldKg: number; unaccountedKg: number };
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
  alerts: { type: string; productId: string; name: string; kg: number; message: string }[];
}
