import * as SQLite from 'expo-sqlite';
import { Receipt } from './receipt';
import { makeReceiptNo } from './receipt';
import { amountCents, sumCents } from './money';

/**
 * Everything the cashier needs lives on the phone, so selling and printing work
 * with no internet at all. A sale is saved here first, then uploaded later.
 */

export type SaleStatus = 'PENDING' | 'SYNCED' | 'REJECTED';

export interface LocalProduct {
  id: string;
  name: string;
  priceCents: number;
  active: boolean;
  /** what the server says is left (as of the last sync) minus sales not yet uploaded */
  remainingG: number;
}

export interface SaleRow {
  id: string;
  receiptNo: string;
  businessName: string;
  cashierName: string;
  paymentMethod: 'CASH' | 'MPESA_MANUAL';
  paymentRef: string | null;
  totalCents: number;
  createdAt: string;
  status: SaleStatus;
  error: string | null;
}

export interface CartLine {
  productId: string;
  productName: string;
  grams: number;
  pricePerKgCents: number;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('butchery-pos.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS products (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          price_cents INTEGER NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          server_stock_g INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS sales (
          id TEXT PRIMARY KEY NOT NULL,
          receipt_no TEXT NOT NULL,
          business_name TEXT NOT NULL,
          cashier_name TEXT NOT NULL,
          payment_method TEXT NOT NULL,
          payment_ref TEXT,
          total_cents INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          error TEXT
        );
        CREATE TABLE IF NOT EXISTS sale_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          sale_id TEXT NOT NULL,
          product_id TEXT NOT NULL,
          product_name TEXT NOT NULL,
          grams INTEGER NOT NULL,
          price_cents INTEGER NOT NULL,
          amount_cents INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
        CREATE INDEX IF NOT EXISTS idx_sales_status ON sales(status);
        CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT);
      `);
      return db;
    })();
  }
  return dbPromise;
}

// ---- small key/value helper ---------------------------------------------------

export async function kvGet(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function kvSet(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, value]);
}

// ---- products and stock -------------------------------------------------------

export async function listProducts(opts: { activeOnly: boolean }): Promise<LocalProduct[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    price_cents: number;
    active: number;
    remaining_g: number;
  }>(
    `SELECT p.id, p.name, p.price_cents, p.active,
            p.server_stock_g - COALESCE((
              SELECT SUM(si.grams) FROM sale_items si
              JOIN sales s ON s.id = si.sale_id
              WHERE si.product_id = p.id AND s.status != 'SYNCED'
            ), 0) AS remaining_g
     FROM products p
     ${opts.activeOnly ? 'WHERE p.active = 1' : ''}
     ORDER BY p.name COLLATE NOCASE`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    priceCents: r.price_cents,
    active: r.active === 1,
    remainingG: r.remaining_g,
  }));
}

/** Replace the product list with what the server sent (small list, so a full replace is simplest and safest). */
export async function replaceProducts(
  items: { id: string; name: string; priceCents: number; active: boolean; stockG: number }[],
): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM products');
    for (const p of items) {
      await db.runAsync(
        'INSERT INTO products (id, name, price_cents, active, server_stock_g) VALUES (?, ?, ?, ?, ?)',
        [p.id, p.name, p.priceCents, p.active ? 1 : 0, p.stockG],
      );
    }
  });
}

// ---- sales --------------------------------------------------------------------

export interface NewSaleInput {
  id: string; // UUID made on the phone, so uploads can be retried safely
  deviceCode: string;
  businessName: string;
  cashierName: string;
  paymentMethod: 'CASH' | 'MPESA_MANUAL';
  paymentRef?: string;
  lines: CartLine[];
}

/** Saves a finished sale and takes the next receipt number, together or not at all. */
export async function createSale(input: NewSaleInput): Promise<Receipt & { id: string }> {
  if (input.lines.length === 0) throw new Error('The cart is empty');
  const db = await getDb();
  const createdAt = new Date().toISOString();

  const items = input.lines.map((l) => ({
    ...l,
    amountCents: amountCents(l.grams, l.pricePerKgCents),
  }));
  const totalCents = sumCents(items.map((i) => i.amountCents));

  let receiptNo = '';
  await db.withTransactionAsync(async () => {
    const counterKey = `counter:${input.deviceCode}`;
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [counterKey]);
    const next = (row ? parseInt(row.value, 10) : 0) + 1;
    await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [counterKey, String(next)]);
    receiptNo = makeReceiptNo(input.deviceCode, next);

    await db.runAsync(
      `INSERT INTO sales (id, receipt_no, business_name, cashier_name, payment_method, payment_ref, total_cents, created_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        input.id,
        receiptNo,
        input.businessName,
        input.cashierName,
        input.paymentMethod,
        input.paymentRef?.trim() || null,
        totalCents,
        createdAt,
      ],
    );
    for (const i of items) {
      await db.runAsync(
        `INSERT INTO sale_items (sale_id, product_id, product_name, grams, price_cents, amount_cents)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.id, i.productId, i.productName, i.grams, i.pricePerKgCents, i.amountCents],
      );
    }
  });

  return {
    id: input.id,
    businessName: input.businessName,
    receiptNo,
    createdAt,
    cashierName: input.cashierName,
    paymentMethod: input.paymentMethod,
    paymentRef: input.paymentRef?.trim() || null,
    items: items.map((i) => ({
      productName: i.productName,
      grams: i.grams,
      pricePerKgCents: i.pricePerKgCents,
      amountCents: i.amountCents,
    })),
    totalCents,
  };
}

export async function listSales(limit = 100): Promise<SaleRow[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>('SELECT * FROM sales ORDER BY created_at DESC LIMIT ?', [limit]);
  return rows.map(toSaleRow);
}

export async function getReceipt(saleId: string): Promise<(Receipt & { id: string; status: SaleStatus; error: string | null }) | null> {
  const db = await getDb();
  const sale = await db.getFirstAsync<any>('SELECT * FROM sales WHERE id = ?', [saleId]);
  if (!sale) return null;
  const items = await db.getAllAsync<any>('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id', [saleId]);
  return {
    id: sale.id,
    businessName: sale.business_name,
    receiptNo: sale.receipt_no,
    createdAt: sale.created_at,
    cashierName: sale.cashier_name,
    paymentMethod: sale.payment_method,
    paymentRef: sale.payment_ref,
    totalCents: sale.total_cents,
    status: sale.status,
    error: sale.error,
    items: items.map((i) => ({
      productName: i.product_name,
      grams: i.grams,
      pricePerKgCents: i.price_cents,
      amountCents: i.amount_cents,
    })),
  };
}

export async function countByStatus(): Promise<{ pending: number; rejected: number }> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ status: string; n: number }>('SELECT status, COUNT(*) AS n FROM sales GROUP BY status');
  const n = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  return { pending: n('PENDING'), rejected: n('REJECTED') };
}

/** Sales waiting to be uploaded, oldest first, with their lines. */
export async function pendingSalesForUpload(limit: number) {
  const db = await getDb();
  const sales = await db.getAllAsync<any>(
    "SELECT * FROM sales WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT ?",
    [limit],
  );
  const out: { sale: any; items: any[] }[] = [];
  for (const sale of sales) {
    const items = await db.getAllAsync<any>('SELECT * FROM sale_items WHERE sale_id = ?', [sale.id]);
    out.push({ sale, items });
  }
  return out;
}

export async function markSales(ids: string[], status: SaleStatus, error?: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync('UPDATE sales SET status = ?, error = ? WHERE id = ?', [status, error ?? null, id]);
    }
  });
}

export async function markRejected(items: { id: string; reason: string }[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const r of items) {
      await db.runAsync("UPDATE sales SET status = 'REJECTED', error = ? WHERE id = ?", [r.reason, r.id]);
    }
  });
}

export async function retryRejected(): Promise<void> {
  const db = await getDb();
  await db.runAsync("UPDATE sales SET status = 'PENDING', error = NULL WHERE status = 'REJECTED'");
}

/** Used when a different business logs in on this phone (only allowed when nothing is waiting to upload). */
export async function wipeAll(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM sale_items');
    await db.runAsync('DELETE FROM sales');
    await db.runAsync('DELETE FROM products');
    await db.runAsync("DELETE FROM kv WHERE key LIKE 'counter:%'");
  });
}

function toSaleRow(r: any): SaleRow {
  return {
    id: r.id,
    receiptNo: r.receipt_no,
    businessName: r.business_name,
    cashierName: r.cashier_name,
    paymentMethod: r.payment_method,
    paymentRef: r.payment_ref,
    totalCents: r.total_cents,
    createdAt: r.created_at,
    status: r.status,
    error: r.error,
  };
}
