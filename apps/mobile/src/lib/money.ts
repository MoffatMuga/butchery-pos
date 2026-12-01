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

/**
 * "Give me KES 500 of beef": how many grams that buys at the given price per kg.
 * Rounded to the nearest gram, so the weight is never exactly what 500.00 buys,
 * which is why the line keeps the stated amount (the server allows up to one gram of difference).
 */
export function gramsForAmount(amountCentsValue: number, pricePerKgCents: number): number {
  if (pricePerKgCents <= 0 || amountCentsValue <= 0) return 0;
  return Math.round((amountCentsValue * 1000) / pricePerKgCents);
}

/** Parses money typed by a person ("500", "1,250", "250.50") into cents. Returns null if not valid. */
export function parseAmountToCents(text: string): number | null {
  const cleaned = text.trim().replace(/[,\s]/g, '');
  if (!/^\d*\.?\d{0,2}$/.test(cleaned) || cleaned === '' || cleaned === '.') return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return Number.isFinite(cents) ? cents : null;
}

/** A quantity as people read it: "1.250" kg normally, or "3" cylinders for a shop that sells by count. Quantities are stored as thousandths either way. */
export function formatQty(grams: number, byCount: boolean): string {
  return byCount ? String(Math.round(grams / 1000)) : formatKg(grams);
}

/** "kg", or "cylinder(s)" for a shop that sells by count */
export function unitName(byCount: boolean, grams = 2000): string {
  return byCount ? (Math.round(grams / 1000) === 1 ? 'cylinder' : 'cylinders') : 'kg';
}
