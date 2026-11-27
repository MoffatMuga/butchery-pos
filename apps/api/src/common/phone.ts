/**
 * Normalises Kenyan phone numbers so "0712 345 678", "+254712345678" and
 * "712345678" all become "254712345678". Anything that does not look like a
 * Kenyan mobile number is returned stripped of spaces/dashes but otherwise
 * unchanged, so non-Kenyan numbers still work as logins.
 */
export function normalizePhone(input: string): string {
  const digits = (input ?? '').replace(/[\s\-().]/g, '').replace(/^\+/, '');
  if (/^0[17]\d{8}$/.test(digits)) return '254' + digits.slice(1);
  if (/^[17]\d{8}$/.test(digits)) return '254' + digits;
  return digits;
}
