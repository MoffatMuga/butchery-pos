import * as SQLite from 'expo-sqlite';
import { PaymentMethod, Receipt, ShopProfile, makeReceiptNo } from './receipt';
import { expectedCashCents, localDayBounds } from './dayclose';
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
  paymentMethod: PaymentMethod;
  paymentRef: string | null;
  customerName: string | null;
  totalCents: number;
  createdAt: string;
  status: SaleStatus;
  error: string | null;
}

export interface LocalCustomer {
  id: string;
  name: string;
  phone: string | null;
  /** what they owe: the server's figure at the last sync, plus credit sales on this phone not uploaded yet, minus payments not uploaded yet */
  owedCents: number;
  pending: boolean;
}

export interface CartLine {
  productId: string;
  productName: string;
  grams: number;
  pricePerKgCents: number;
  /** "Sell by amount": the exact money the customer asked for. Without it, the amount is weight x price. */
  fixedAmountCents?: number;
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
        CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          phone TEXT,
          server_owed_cents INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'SYNCED',
          error TEXT
        );
        CREATE TABLE IF NOT EXISTS customer_payments (
          id TEXT PRIMARY KEY NOT NULL,
          customer_id TEXT NOT NULL,
          amount_cents INTEGER NOT NULL,
          method TEXT NOT NULL,
          ref TEXT,
          created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          error TEXT
        );
        CREATE TABLE IF NOT EXISTS expenses (
          id TEXT PRIMARY KEY NOT NULL,
          category TEXT NOT NULL,
          description TEXT,
          amount_cents INTEGER NOT NULL,
          paid_from_cash INTEGER NOT NULL DEFAULT 1,
          product_id TEXT,
          product_name TEXT,
          grams INTEGER,
          user_id TEXT,
          created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          error TEXT
        );
        CREATE TABLE IF NOT EXISTS day_closes (
          id TEXT PRIMARY KEY NOT NULL,
          date TEXT NOT NULL,
          opening_cents INTEGER NOT NULL,
          counted_cents INTEGER NOT NULL,
          expected_cents INTEGER NOT NULL,
          note TEXT,
          user_id TEXT,
          created_at TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          error TEXT
        );
      `);
      // Phones that already have the app keep their old tables, so new columns are added in place
      const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(sales)');
      const have = new Set(cols.map((c) => c.name));
      for (const [name, type] of [
        ['customer_id', 'TEXT'],
        ['customer_name', 'TEXT'],
        ['mpesa_payment_id', 'TEXT'],
        ['cashier_id', 'TEXT'],
        ['cash_given_cents', 'INTEGER'],
      ] as const) {
        if (!have.has(name)) await db.execAsync(`ALTER TABLE sales ADD COLUMN ${name} ${type}`);
      }
      const payCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(customer_payments)');
      if (!payCols.some((c) => c.name === 'user_id')) await db.execAsync('ALTER TABLE customer_payments ADD COLUMN user_id TEXT');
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
  cashierId?: string;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  /** Required for credit sales */
  customer?: { id: string; name: string };
  /** Set when the customer paid through an M-Pesa STK push */
  mpesaPaymentId?: string;
  /** Cash sales: what the customer handed over (cents). Only passed when it covers the total. */
  cashGivenCents?: number;
  lines: CartLine[];
}

/** Saves a finished sale and takes the next receipt number, together or not at all. */
export async function createSale(input: NewSaleInput): Promise<Receipt & { id: string }> {
  if (input.lines.length === 0) throw new Error('The cart is empty');
  const db = await getDb();
  const createdAt = new Date().toISOString();

  if (input.paymentMethod === 'CREDIT' && !input.customer) throw new Error('Choose the customer who is taking this on credit');

  const items = input.lines.map((l) => ({
    ...l,
    amountCents: l.fixedAmountCents ?? amountCents(l.grams, l.pricePerKgCents),
  }));
  const totalCents = sumCents(items.map((i) => i.amountCents));

  // Cash taken: kept only when it covers the total; the change is worked out from it, never typed in
  const cashGiven = input.paymentMethod === 'CASH' && input.cashGivenCents !== undefined && input.cashGivenCents >= totalCents ? input.cashGivenCents : null;

  let receiptNo = '';
  await db.withTransactionAsync(async () => {
    const counterKey = `counter:${input.deviceCode}`;
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', [counterKey]);
    const next = (row ? parseInt(row.value, 10) : 0) + 1;
    await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [counterKey, String(next)]);
    receiptNo = makeReceiptNo(input.deviceCode, next);

    await db.runAsync(
      `INSERT INTO sales (id, receipt_no, business_name, cashier_name, payment_method, payment_ref, total_cents, created_at, status, customer_id, customer_name, mpesa_payment_id, cashier_id, cash_given_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?)`,
      [
        input.id,
        receiptNo,
        input.businessName,
        input.cashierName,
        input.paymentMethod,
        input.paymentRef?.trim() || null,
        totalCents,
        createdAt,
        input.paymentMethod === 'CREDIT' ? input.customer!.id : null,
        input.paymentMethod === 'CREDIT' ? input.customer!.name : null,
        input.mpesaPaymentId ?? null,
        input.cashierId ?? null,
        cashGiven,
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

  const balanceCents = input.paymentMethod === 'CREDIT' ? await customerOwedCents(input.customer!.id) : null;

  return {
    id: input.id,
    businessName: input.businessName,
    shop: await getShopProfile(),
    byCount: (await kvGet('sell_by_count')) === '1',
    receiptNo,
    createdAt,
    cashierName: input.cashierName,
    paymentMethod: input.paymentMethod,
    paymentRef: input.paymentRef?.trim() || null,
    customerName: input.paymentMethod === 'CREDIT' ? input.customer!.name : null,
    balanceCents,
    items: items.map((i) => ({
      productName: i.productName,
      grams: i.grams,
      pricePerKgCents: i.pricePerKgCents,
      amountCents: i.amountCents,
    })),
    totalCents,
    cashGivenCents: cashGiven,
    changeCents: cashGiven !== null ? cashGiven - totalCents : null,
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
    shop: await getShopProfile(),
    byCount: (await kvGet('sell_by_count')) === '1',
    receiptNo: sale.receipt_no,
    createdAt: sale.created_at,
    cashierName: sale.cashier_name,
    paymentMethod: sale.payment_method,
    paymentRef: sale.payment_ref,
    customerName: sale.customer_name ?? null,
    balanceCents: sale.payment_method === 'CREDIT' && sale.customer_id ? await customerOwedCents(sale.customer_id) : null,
    totalCents: sale.total_cents,
    cashGivenCents: sale.cash_given_cents ?? null,
    changeCents: sale.cash_given_cents != null ? sale.cash_given_cents - sale.total_cents : null,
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
  const count = async (table: string) => {
    const rows = await db.getAllAsync<{ status: string; n: number }>(`SELECT status, COUNT(*) AS n FROM ${table} GROUP BY status`);
    return (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  };
  const [sales, customers, payments, expenses, closes] = await Promise.all([count('sales'), count('customers'), count('customer_payments'), count('expenses'), count('day_closes')]);
  return {
    pending: sales('PENDING') + customers('PENDING') + payments('PENDING') + expenses('PENDING') + closes('PENDING'),
    rejected: sales('REJECTED') + customers('REJECTED') + payments('REJECTED') + expenses('REJECTED') + closes('REJECTED'),
  };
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
  await db.runAsync("UPDATE customers SET status = 'PENDING', error = NULL WHERE status = 'REJECTED'");
  await db.runAsync("UPDATE customer_payments SET status = 'PENDING', error = NULL WHERE status = 'REJECTED'");
  await db.runAsync("UPDATE expenses SET status = 'PENDING', error = NULL WHERE status = 'REJECTED'");
  await db.runAsync("UPDATE day_closes SET status = 'PENDING', error = NULL WHERE status = 'REJECTED'");
}

/** Used when a different business logs in on this phone (only allowed when nothing is waiting to upload). */
export async function wipeAll(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM sale_items');
    await db.runAsync('DELETE FROM sales');
    await db.runAsync('DELETE FROM products');
    await db.runAsync('DELETE FROM customers');
    await db.runAsync('DELETE FROM customer_payments');
    await db.runAsync('DELETE FROM expenses');
    await db.runAsync('DELETE FROM day_closes');
    await db.runAsync("DELETE FROM kv WHERE key = 'shop_profile'");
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
    customerName: r.customer_name ?? null,
    totalCents: r.total_cents,
    createdAt: r.created_at,
    status: r.status,
    error: r.error,
  };
}


// ---- customers (credit / deni) ------------------------------------------------

/** What one customer owes right now, counting everything on this phone that has not uploaded yet */
export async function customerOwedCents(customerId: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ owed: number | null }>(
    `SELECT c.server_owed_cents
            + COALESCE((SELECT SUM(s.total_cents) FROM sales s WHERE s.customer_id = c.id AND s.payment_method = 'CREDIT' AND s.status != 'SYNCED'), 0)
            - COALESCE((SELECT SUM(p.amount_cents) FROM customer_payments p WHERE p.customer_id = c.id AND p.status != 'SYNCED'), 0) AS owed
     FROM customers c WHERE c.id = ?`,
    [customerId],
  );
  return row?.owed ?? 0;
}

export async function listCustomers(): Promise<LocalCustomer[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; name: string; phone: string | null; status: string; owed: number }>(
    `SELECT c.id, c.name, c.phone, c.status,
            c.server_owed_cents
            + COALESCE((SELECT SUM(s.total_cents) FROM sales s WHERE s.customer_id = c.id AND s.payment_method = 'CREDIT' AND s.status != 'SYNCED'), 0)
            - COALESCE((SELECT SUM(p.amount_cents) FROM customer_payments p WHERE p.customer_id = c.id AND p.status != 'SYNCED'), 0) AS owed
     FROM customers c
     ORDER BY c.name COLLATE NOCASE`,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, owedCents: r.owed, pending: r.status !== 'SYNCED' }));
}

/** Adds a customer on the phone (works offline); it is uploaded with the next sync. */
export async function addCustomer(input: { id: string; name: string; phone?: string }): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('Enter the customer\'s name');
  const db = await getDb();
  await db.runAsync("INSERT INTO customers (id, name, phone, server_owed_cents, status) VALUES (?, ?, ?, 0, 'PENDING')", [
    input.id,
    name,
    input.phone?.trim() || null,
  ]);
}

/** Replaces customers with the server's list, but keeps the ones added on this phone that have not uploaded yet. */
export async function replaceCustomers(items: { id: string; name: string; phone: string | null; owedCents: number }[]): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM customers WHERE status = 'SYNCED'");
    for (const c of items) {
      await db.runAsync(
        "INSERT OR REPLACE INTO customers (id, name, phone, server_owed_cents, status) VALUES (?, ?, ?, ?, 'SYNCED')",
        [c.id, c.name, c.phone, c.owedCents],
      );
    }
  });
}

export async function addCustomerPayment(input: {
  id: string;
  customerId: string;
  amountCents: number;
  method: 'CASH' | 'MPESA_MANUAL';
  ref?: string;
  userId?: string;
}): Promise<void> {
  if (input.amountCents <= 0) throw new Error('Enter the amount paid');
  const db = await getDb();
  await db.runAsync(
    "INSERT INTO customer_payments (id, customer_id, amount_cents, method, ref, created_at, status, user_id) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)",
    [input.id, input.customerId, input.amountCents, input.method, input.ref?.trim() || null, new Date().toISOString(), input.userId ?? null],
  );
}

export async function pendingCustomersForUpload(limit: number) {
  const db = await getDb();
  return db.getAllAsync<{ id: string; name: string; phone: string | null }>(
    "SELECT id, name, phone FROM customers WHERE status = 'PENDING' LIMIT ?",
    [limit],
  );
}

export async function pendingPaymentsForUpload(limit: number) {
  const db = await getDb();
  return db.getAllAsync<{ id: string; customer_id: string; amount_cents: number; method: 'CASH' | 'MPESA_MANUAL' | 'MPESA'; ref: string | null; created_at: string }>(
    "SELECT id, customer_id, amount_cents, method, ref, created_at FROM customer_payments WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT ?",
    [limit],
  );
}

export async function markCustomers(ids: string[], status: 'SYNCED' | 'REJECTED', error?: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('UPDATE customers SET status = ?, error = ? WHERE id = ?', [status, error ?? null, id]);
  });
}

export async function markPayments(ids: string[], status: 'SYNCED' | 'REJECTED', error?: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('UPDATE customer_payments SET status = ?, error = ? WHERE id = ?', [status, error ?? null, id]);
  });
}


// ---- shop details printed on receipts ------------------------------------------

export async function getShopProfile(): Promise<ShopProfile | null> {
  const raw = await kvGet('shop_profile');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ShopProfile;
  } catch {
    return null;
  }
}

export async function saveShopProfile(p: ShopProfile): Promise<void> {
  await kvSet('shop_profile', JSON.stringify(p));
}

// ---- expenses -------------------------------------------------------------------

export interface LocalExpense {
  id: string;
  category: string;
  description: string | null;
  amountCents: number;
  paidFromCash: boolean;
  productName: string | null;
  grams: number | null;
  createdAt: string;
  status: string;
}

export async function addExpense(input: {
  id: string;
  userId: string;
  category: string;
  description?: string;
  amountCents: number;
  paidFromCash: boolean;
  product?: { id: string; name: string };
  grams?: number;
}): Promise<void> {
  if (input.amountCents <= 0) throw new Error('Enter the amount spent');
  if (!!input.product !== !!input.grams) throw new Error('For stock bought, give both the item and the quantity');
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO expenses (id, category, description, amount_cents, paid_from_cash, product_id, product_name, grams, user_id, created_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [
      input.id,
      input.category,
      input.description?.trim() || null,
      input.amountCents,
      input.paidFromCash ? 1 : 0,
      input.product?.id ?? null,
      input.product?.name ?? null,
      input.grams ?? null,
      input.userId,
      new Date().toISOString(),
    ],
  );
}

/** Expenses recorded on this phone for one local day, newest first */
export async function listExpensesForDay(date: string): Promise<LocalExpense[]> {
  const db = await getDb();
  const { from, to } = localDayBounds(date);
  const rows = await db.getAllAsync<any>('SELECT * FROM expenses WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC', [from, to]);
  return rows.map((r) => ({
    id: r.id,
    category: r.category,
    description: r.description,
    amountCents: r.amount_cents,
    paidFromCash: r.paid_from_cash === 1,
    productName: r.product_name,
    grams: r.grams,
    createdAt: r.created_at,
    status: r.status,
  }));
}

export async function pendingExpensesForUpload(limit: number) {
  const db = await getDb();
  return db.getAllAsync<any>("SELECT * FROM expenses WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT ?", [limit]);
}

export async function markExpenses(ids: string[], status: 'SYNCED' | 'REJECTED', error?: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('UPDATE expenses SET status = ?, error = ? WHERE id = ?', [status, error ?? null, id]);
  });
}

// ---- end-of-day cash count ------------------------------------------------------

export interface DayFigures {
  cashSalesCents: number;
  mpesaSalesCents: number;
  creditSalesCents: number;
  cashPaymentsCents: number;
  cashExpensesCents: number;
}

/** What this cashier has recorded on this phone for one local day. Rejected sales are left out, as the server will not count them. */
export async function dayFigures(date: string, userId: string): Promise<DayFigures> {
  const db = await getDb();
  const { from, to } = localDayBounds(date);
  const sales = await db.getAllAsync<{ payment_method: string; total: number }>(
    `SELECT payment_method, COALESCE(SUM(total_cents), 0) AS total FROM sales
     WHERE created_at >= ? AND created_at < ? AND status != 'REJECTED' AND (cashier_id = ? OR cashier_id IS NULL)
     GROUP BY payment_method`,
    [from, to, userId],
  );
  const by = (...methods: string[]) => sales.filter((s) => methods.includes(s.payment_method)).reduce((a, s) => a + s.total, 0);
  const pay = await db.getFirstAsync<{ t: number | null }>(
    `SELECT SUM(amount_cents) AS t FROM customer_payments
     WHERE method = 'CASH' AND created_at >= ? AND created_at < ? AND status != 'REJECTED' AND (user_id = ? OR user_id IS NULL)`,
    [from, to, userId],
  );
  const exp = await db.getFirstAsync<{ t: number | null }>(
    `SELECT SUM(amount_cents) AS t FROM expenses
     WHERE paid_from_cash = 1 AND created_at >= ? AND created_at < ? AND status != 'REJECTED' AND (user_id = ? OR user_id IS NULL)`,
    [from, to, userId],
  );
  return {
    cashSalesCents: by('CASH'),
    mpesaSalesCents: by('MPESA', 'MPESA_MANUAL'),
    creditSalesCents: by('CREDIT'),
    cashPaymentsCents: pay?.t ?? 0,
    cashExpensesCents: exp?.t ?? 0,
  };
}

export interface LocalClose {
  id: string;
  date: string;
  openingCents: number;
  countedCents: number;
  expectedCents: number;
  note: string | null;
  status: string;
}

export async function getClose(date: string, userId: string): Promise<LocalClose | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<any>('SELECT * FROM day_closes WHERE date = ? AND (user_id = ? OR user_id IS NULL) ORDER BY created_at DESC LIMIT 1', [date, userId]);
  return r
    ? { id: r.id, date: r.date, openingCents: r.opening_cents, countedCents: r.counted_cents, expectedCents: r.expected_cents, note: r.note, status: r.status }
    : null;
}

/** Saves the count. Counting the same day again replaces the earlier count (the server does the same). */
export async function saveClose(input: { id: string; userId: string; date: string; openingCents: number; countedCents: number; note?: string }): Promise<void> {
  const db = await getDb();
  const f = await dayFigures(input.date, input.userId);
  const expected = expectedCashCents({ openingCents: input.openingCents, ...f });
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM day_closes WHERE date = ? AND (user_id = ? OR user_id IS NULL)', [input.date, input.userId]);
    await db.runAsync(
      `INSERT INTO day_closes (id, date, opening_cents, counted_cents, expected_cents, note, user_id, created_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [input.id, input.date, input.openingCents, input.countedCents, expected, input.note?.trim() || null, input.userId, new Date().toISOString()],
    );
  });
  await kvSet('last_counted_cents', String(input.countedCents));
}

export async function pendingClosesForUpload(limit: number) {
  const db = await getDb();
  return db.getAllAsync<any>("SELECT * FROM day_closes WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT ?", [limit]);
}

export async function markCloses(ids: string[], status: 'SYNCED' | 'REJECTED', error?: string): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('UPDATE day_closes SET status = ?, error = ? WHERE id = ?', [status, error ?? null, id]);
  });
}
