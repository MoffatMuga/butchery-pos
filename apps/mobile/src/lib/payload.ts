import type { PushClose, PushCustomer, PushExpense, PushPayment, PushSale } from './api';

/** Row shapes as stored in the phone's SQLite tables (see db.ts) */
export interface SaleRowDb {
  id: string;
  receipt_no: string;
  payment_method: 'CASH' | 'MPESA_MANUAL' | 'MPESA' | 'CREDIT';
  payment_ref: string | null;
  customer_id?: string | null;
  mpesa_payment_id?: string | null;
  cash_given_cents?: number | null;
  created_at: string;
}
export interface SaleItemRowDb {
  product_id: string;
  grams: number;
  price_cents: number;
  amount_cents: number;
}
export interface CustomerRowDb {
  id: string;
  name: string;
  phone: string | null;
}
export interface PaymentRowDb {
  id: string;
  customer_id: string;
  amount_cents: number;
  method: 'CASH' | 'MPESA_MANUAL' | 'MPESA';
  ref: string | null;
  created_at: string;
}

/** Turns a locally saved sale into exactly what POST /sync/push expects. Kept free of React Native imports so it can be tested in Node. */
export function buildPushSale(sale: SaleRowDb, items: SaleItemRowDb[], deviceId: string): PushSale {
  return {
    id: sale.id,
    receiptNo: sale.receipt_no,
    paymentMethod: sale.payment_method,
    ...(sale.payment_ref ? { paymentRef: sale.payment_ref } : {}),
    ...(sale.customer_id ? { customerId: sale.customer_id } : {}),
    ...(sale.mpesa_payment_id ? { mpesaPaymentId: sale.mpesa_payment_id } : {}),
    ...(sale.payment_method === 'CASH' && sale.cash_given_cents != null ? { cashGiven: sale.cash_given_cents / 100 } : {}),
    createdAt: sale.created_at,
    deviceId,
    items: items.map((i) => ({
      productId: i.product_id,
      // grams are whole numbers, so dividing by 1000 gives at most 3 decimals: exactly what the API accepts
      weightKg: i.grams / 1000,
      pricePerKg: i.price_cents / 100,
      // always sent: for a normal line it equals weight x price; for "sell by amount" it is the exact KES the customer asked for
      amount: i.amount_cents / 100,
    })),
  };
}

export function buildPushCustomer(c: CustomerRowDb): PushCustomer {
  return { id: c.id, name: c.name, ...(c.phone ? { phone: c.phone } : {}) };
}

export function buildPushPayment(p: PaymentRowDb): PushPayment {
  return {
    id: p.id,
    customerId: p.customer_id,
    amount: p.amount_cents / 100,
    method: p.method,
    ...(p.ref ? { ref: p.ref } : {}),
    createdAt: p.created_at,
  };
}

export interface ExpenseRowDb {
  id: string;
  category: string;
  description: string | null;
  amount_cents: number;
  paid_from_cash: number;
  product_id: string | null;
  grams: number | null;
  created_at: string;
}

export interface CloseRowDb {
  id: string;
  date: string;
  opening_cents: number;
  counted_cents: number;
  note: string | null;
  created_at: string;
}

export function buildPushExpense(x: ExpenseRowDb): PushExpense {
  return {
    id: x.id,
    category: x.category,
    ...(x.description ? { description: x.description } : {}),
    amount: x.amount_cents / 100,
    paidFromCash: x.paid_from_cash === 1,
    ...(x.product_id && x.grams ? { productId: x.product_id, kg: x.grams / 1000 } : {}),
    createdAt: x.created_at,
  };
}

export function buildPushClose(c: CloseRowDb): PushClose {
  return {
    id: c.id,
    date: c.date,
    openingFloat: c.opening_cents / 100,
    countedCash: c.counted_cents / 100,
    ...(c.note ? { note: c.note } : {}),
    createdAt: c.created_at,
  };
}
