import { api, ApiError } from './api';
import { buildPushSale } from './payload';
import { kgToGrams, priceToCents } from './money';
import { markRejected, markSales, pendingSalesForUpload, replaceProducts } from './db';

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

  // ---- push ----
  for (;;) {
    const batch = await pendingSalesForUpload(BATCH);
    if (batch.length === 0) break;

    const payload = batch.map(({ sale, items }) => buildPushSale(sale, items, creds.deviceId));

    const res = await api.push(creds.apiUrl, creds.token, creds.deviceId, payload);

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

  // ---- pull ----
  const pull = await api.pull(creds.apiUrl, creds.token);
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

  return { uploaded, rejected, stillPending, pulled: true };
}

export function describeSyncError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.isAuth) return 'Your login has expired. Sign in again. Your unsent sales are safe on this phone.';
    return e.message;
  }
  return 'Sync failed. It will try again automatically.';
}
