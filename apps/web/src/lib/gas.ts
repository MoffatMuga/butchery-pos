/** Gas items are named "Brand · size", for example "Total · 6kg". These split and join that name. */
export const GAS_SEP = ' · ';

export function gasName(brand: string, size: string): string {
  return `${brand.trim()}${GAS_SEP}${size.trim()}`;
}

export function splitGas(name: string): { brand: string; size: string } {
  const i = name.indexOf(GAS_SEP);
  return i < 0 ? { brand: name, size: '' } : { brand: name.slice(0, i), size: name.slice(i + GAS_SEP.length) };
}

/** Turns what an owner types ("6", "6kg", "22.5 kg") into "6kg" */
export function normalizeSize(input: string): string {
  const t = input.trim().replace(/\s*kg$/i, '').trim();
  return t ? `${t}kg` : '';
}
