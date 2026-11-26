import type { PushSale } from './api';

/** Row shapes as stored in the phone's SQLite tables (see db.ts) */
export interface SaleRowDb {
  id: string;
  receipt_no: string;
  payment_method: 'CASH' | 'MPESA_MANUAL';
  payment_ref: string | null;
  created_at: string;
}
export interface SaleItemRowDb {
  product_id: string;
  grams: number;
  price_cents: number;
}

/** Turns a locally saved sale into exactly what POST /sync/push expects. Kept free of React Native imports so it can be tested in Node. */
export function buildPushSale(sale: SaleRowDb, items: SaleItemRowDb[], deviceId: string): PushSale {
  return {
    id: sale.id,
    receiptNo: sale.receipt_no,
    paymentMethod: sale.payment_method,
    ...(sale.payment_ref ? { paymentRef: sale.payment_ref } : {}),
    createdAt: sale.created_at,
    deviceId,
    items: items.map((i) => ({
      productId: i.product_id,
      // grams are whole numbers, so dividing by 1000 gives at most 3 decimals: exactly what the API accepts
      weightKg: i.grams / 1000,
      pricePerKg: i.price_cents / 100,
    })),
  };
}
