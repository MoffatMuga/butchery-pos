/**
 * Money and weight are held as whole numbers so nothing drifts:
 *   weight  -> grams        (1.250 kg = 1250)
 *   price   -> cents per kg (KES 700.00 = 70000)
 *   amount  -> cents
 *
 * Rounding matches the API exactly (round half up to the cent), so the receipt
 * the cashier prints is always the same figure the server stores.
 */

export function amountCents(grams: number, pricePerKgCents: number): number {
  return Math.floor((grams * pricePerKgCents + 500) / 1000);
}

export function sumCents(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/** "1,250.00" */
export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}${whole}.${String(abs % 100).padStart(2, '0')}`;
}

export function formatKes(cents: number): string {
  return `KES ${formatMoney(cents)}`;
}

/** "1.250" */
export function formatKg(grams: number): string {
  const sign = grams < 0 ? '-' : '';
  const abs = Math.abs(Math.round(grams));
  return `${sign}${Math.floor(abs / 1000)}.${String(abs % 1000).padStart(3, '0')}`;
}

/** Parses what a person types ("1.5", "1,5", " 0.250 ") into grams. Returns null if not a valid weight. */
export function parseKgToGrams(text: string): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === '' || cleaned === '.') return null;
  const grams = Math.round(parseFloat(cleaned) * 1000);
  return Number.isFinite(grams) ? grams : null;
}

/** Server sends prices as numbers like 700 or 699.5 */
export function priceToCents(price: number): number {
  return Math.round(price * 100);
}

export function kgToGrams(kg: number): number {
  return Math.round(kg * 1000);
}
