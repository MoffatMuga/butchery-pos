import { api, ApiError } from './api';
import { buildPushClose, buildPushCustomer, buildPushExpense, buildPushPayment, buildPushSale } from './payload';
import { kgToGrams, priceToCents } from './money';
import { kvGet } from './db';
import {
  kvSet,
  markCloses,
  markCustomers,
  markExpenses,
  pendingClosesForUpload,
  pendingExpensesForUpload,
  saveShopProfile,
  markPayments,
  markRejected,
  markSales,
  pendingCustomersForUpload,
  pendingPaymentsForUpload,
  pendingSalesForUpload,
  replaceCustomers,
  replaceProducts,
} from './db';

export interface SyncCredentials {
  apiUrl: string;
  token: string;
  deviceId: string;
}

export interface SyncResult {
  uploaded: number;
  rejected: number;
  stillPending: number;
  pulled: boolean;
}

const BATCH = 100;

// The server reports this for a genuine server-side hiccup. Such a sale is fine and must be retried, not rejected.
const TRANSIENT_REASONS = new Set(['Unexpected error']);

let running: Promise<SyncResult> | null = null;

/**
 * 1. Upload every waiting sale (safe to repeat: the server ignores sales it already has).
 * 2. Download products, prices and remaining stock.
 * Uploading comes first so the stock figures we download already include these sales.
 * Only one sync runs at a time; a second call just waits for the first one.
 */
export function syncNow(creds: SyncCredentials): Promise<SyncResult> {
  if (!running) {
    running = doSync(creds).finally(() => {
      running = null;
    });
  }
  return running;
}

async function doSync(creds: SyncCredentials): Promise<SyncResult> {
  let uploaded = 0;
  let rejected = 0;
  let stillPending = 0;

  // ---- push customers and their payments first: a credit sale may point at a customer added on this phone ----
  {
    const customers = await pendingCustomersForUpload(BATCH);
    const payments = await pendingPaymentsForUpload(BATCH);
    const expenses = await pendingExpensesForUpload(BATCH);
    const branchSel = (await kvGet('branch_sel')) || null;
    if (customers.length + payments.length + expenses.length > 0) {
      const res = await api.push(creds.apiUrl, creds.token, creds.deviceId, {
        sales: [],
        customers: customers.map(buildPushCustomer),
        payments: payments.map(buildPushPayment),
        expenses: expenses.map((x) => ({ ...buildPushExpense(x), ...(branchSel ? { branchId: branchSel } : {}) })),
      });
      await markExpenses(res.expenses?.accepted ?? [], 'SYNCED');
      for (const r of (res.expenses?.rejected ?? []).filter((x) => !TRANSIENT_REASONS.has(x.reason))) {
        await markExpenses([r.id], 'REJECTED', r.reason);
        rejected += 1;
      }
      await markCustomers(res.customers?.accepted ?? [], 'SYNCED');
      await markPayments(res.payments?.accepted ?? [], 'SYNCED');
      for (const r of (res.customers?.rejected ?? []).filter((x) => !TRANSIENT_REASONS.has(x.reason))) {
        await markCustomers([r.id], 'REJECTED', r.reason);
        rejected += 1;
      }
      for (const r of (res.payments?.rejected ?? []).filter((x) => !TRANSIENT_REASONS.has(x.reason))) {
        await markPayments([r.id], 'REJECTED', r.reason);
        rejected += 1;
      }
    }
  }

  // ---- push sales ----
  for (;;) {
    const batch = await pendingSalesForUpload(BATCH);
    if (batch.length === 0) break;

    const working = (await kvGet('branch_sel')) || null;
    const payload = batch.map(({ sale, items }) => ({ ...buildPushSale(sale, items, creds.deviceId), ...(working ? { branchId: working } : {}) }));

    const res = await api.push(creds.apiUrl, creds.token, creds.deviceId, { sales: payload });

    const ok = [...res.created, ...res.duplicates];
    await markSales(ok, 'SYNCED');
    uploaded += ok.length;

    const permanent = res.rejected.filter((r) => !TRANSIENT_REASONS.has(r.reason));
    const transient = res.rejected.length - permanent.length;
    await markRejected(permanent);
    rejected += permanent.length;
    stillPending += transient;

    // If anything in this batch stayed pending, stop here: looping again would just resend it forever.
    if (transient > 0) break;
    // A batch that made no progress at all would also loop forever.
    if (ok.length + permanent.length === 0) break;
  }

  // ---- push the day's cash counts last: the server adds up that day's sales when it saves one ----
  {
    const closes = await pendingClosesForUpload(50);
    // A count is only worth sending once every sale and expense before it has gone up
    if (closes.length > 0 && stillPending === 0) {
      const res = await api.push(creds.apiUrl, creds.token, creds.deviceId, { sales: [], closes: closes.map(buildPushClose) });
      await markCloses(res.closes?.accepted ?? [], 'SYNCED');
      for (const r of (res.closes?.rejected ?? []).filter((x) => !TRANSIENT_REASONS.has(x.reason))) {
        await markCloses([r.id], 'REJECTED', r.reason);
        rejected += 1;
      }
    }
  }

  // ---- pull ----
  const pull = await api.pull(creds.apiUrl, creds.token, (await kvGet('branch_sel')) || null);
  const stockById = new Map(pull.stock.map((s) => [s.productId, kgToGrams(s.remainingKg)]));
  await replaceProducts(
    pull.products.map((p) => ({
      id: p.id,
      name: p.name,
      priceCents: priceToCents(p.pricePerKg),
      active: p.active,
      stockG: stockById.get(p.id) ?? 0,
    })),
  );

  await replaceCustomers(pull.customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone, owedCents: priceToCents(c.owed) })));
  await saveShopProfile({ phone: pull.business.phone ?? null, address: pull.business.address ?? null, footer: pull.business.receiptFooter ?? null });
  await kvSet('shop_type', pull.business.shopType ?? '');
  await kvSet('tracks_stock', pull.business.tracksStock === false ? '0' : '1');
  await kvSet('sell_by_count', pull.business.sellByCount ? '1' : '0');
  await kvSet('weigh_only', pull.business.weighOnly ? '1' : '0');
  await kvSet('mpesa_enabled', pull.mpesa.enabled ? '1' : '0');
  await kvSet('pesapal_enabled', pull.pesapal?.enabled ? '1' : '0');
  await kvSet('subscription', JSON.stringify(pull.subscription ?? null));
  await kvSet('branch', JSON.stringify(pull.branch ?? null));
  await kvSet('branches', JSON.stringify(pull.branches ?? []));

  return { uploaded, rejected, stillPending, pulled: true };
}

export function describeSyncError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.isAuth) return 'Your login has expired. Sign in again. Your unsent sales are safe on this phone.';
    return e.message;
  }
  return 'Sync failed. It will try again automatically.';
}
