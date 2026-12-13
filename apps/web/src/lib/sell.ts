// Money and weight maths for the web Sell screen. Whole grams and whole cents, exactly like the phone app,
// so a sale rung up here comes out to the same amount the server works out.

/** "weight x price per kg", in cents, rounded half-up */
export const amountCents = (grams: number, pricePerKgCents: number) => Math.floor((grams * pricePerKgCents + 500) / 1000);

/** "KES 500 worth": how many grams that buys */
export const gramsForAmount = (amount: number, pricePerKgCents: number) =>
  pricePerKgCents <= 0 || amount <= 0 ? 0 : Math.round((amount * 1000) / pricePerKgCents);

/** Typed money ("500", "1,250", "250.50") to cents. null when it is not a valid amount. */
export function parseCents(text: string): number | null {
  const t = text.trim().replace(/[,\s]/g, '');
  if (!/^\d*\.?\d{0,2}$/.test(t) || t === '' || t === '.') return null;
  return Math.round(parseFloat(t) * 100);
}

/** Typed kg ("1.25") to grams. null when it is not a valid weight. */
export function parseGrams(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d*\.?\d{0,3}$/.test(t) || t === '' || t === '.') return null;
  return Math.round(parseFloat(t) * 1000);
}

export interface CartLine {
  productId: string;
  productName: string;
  grams: number;
  pricePerKgCents: number;
  /** set when sold "by amount": the exact money asked for */
  fixedAmountCents?: number;
}

export const lineTotal = (l: CartLine) => l.fixedAmountCents ?? amountCents(l.grams, l.pricePerKgCents);
export const cartTotal = (cart: CartLine[]) => cart.reduce((s, l) => s + lineTotal(l), 0);

/** Adds a line; the same item at the same price (not sold by amount) merges into one line, like a real till */
export function addLine(cart: CartLine[], line: CartLine): CartLine[] {
  if (line.fixedAmountCents === undefined) {
    const i = cart.findIndex((l) => l.productId === line.productId && l.pricePerKgCents === line.pricePerKgCents && l.fixedAmountCents === undefined);
    if (i >= 0) {
      const next = [...cart];
      next[i] = { ...next[i], grams: next[i].grams + line.grams };
      return next;
    }
  }
  return [...cart, line];
}

export const centsToKes = (c: number) => (c / 100).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const gramsToKg = (g: number) => (g / 1000).toFixed(3).replace(/\.?0+$/, '') || '0';
/** gas: quantities are cylinders, stored as 1000 "grams" each */
export const qtyText = (g: number, byCount: boolean) => (byCount ? String(Math.round(g / 1000)) : gramsToKg(g));

/** A receipt number that cannot clash with a phone's ("D1-000123"): W, the date, then random letters */
export function newReceiptNo(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
  return `W${d}-${rand}`;
}
