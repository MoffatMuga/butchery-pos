import { formatKg, formatMoney } from './money';

export interface ReceiptItem {
  productName: string;
  grams: number;
  pricePerKgCents: number;
  amountCents: number;
}

/** What the owner chose to print on every receipt, besides the shop's name */
export interface ShopProfile {
  phone?: string | null;
  address?: string | null;
  footer?: string | null;
}

export const DEFAULT_FOOTER = 'Thank you, karibu tena!';

export interface Receipt {
  businessName: string;
  shop?: ShopProfile | null;
  receiptNo: string;
  createdAt: string; // ISO
  cashierName: string;
  paymentMethod: PaymentMethod;
  paymentRef?: string | null;
  /** Credit sales: who owes, and what they owe in total right now (including this sale) */
  customerName?: string | null;
  balanceCents?: number | null;
  items: ReceiptItem[];
  totalCents: number;
  /** Cash sales: what the customer handed over and the change returned (cents) */
  cashGivenCents?: number | null;
  changeCents?: number | null;
  /** gas shops: quantities are cylinders, not kg */
  byCount?: boolean;
}

export type PaymentMethod = 'CASH' | 'MPESA_MANUAL' | 'MPESA' | 'CREDIT';

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  MPESA_MANUAL: 'M-Pesa',
  MPESA: 'M-Pesa',
  CREDIT: 'On credit',
};

/** 58mm thermal printers fit 32 characters per line, 80mm fits 48. */
export const WIDTH_58MM = 32;
export const WIDTH_80MM = 48;

const center = (text: string, width: number) => {
  const t = text.slice(0, width);
  return ' '.repeat(Math.max(0, Math.floor((width - t.length) / 2))) + t;
};

/** Breaks a long line (an address, say) into centred lines that fit the paper */
const wrapCentered = (text: string, width: number): string[] => {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const w = word.slice(0, width);
    if (!line) line = w;
    else if (line.length + 1 + w.length <= width) line += ' ' + w;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out.map((l) => center(l, width));
};

const leftRight = (left: string, right: string, width: number) => {
  const space = width - left.length - right.length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  return left.slice(0, Math.max(1, width - right.length - 1)) + ' ' + right;
};


/** "24 Nov 2026 14:05" in the phone's local time */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * The receipt as plain text lines. This one function feeds the on-screen preview,
 * the share-to-WhatsApp text, and (later) the ESC/POS thermal printer, so what you
 * see on screen is exactly what will print.
 */
export function buildReceiptLines(r: Receipt, width: number = WIDTH_58MM): string[] {
  const rule = '-'.repeat(width);
  const lines: string[] = [];

  lines.push(center(r.businessName.toUpperCase(), width));
  if (r.shop?.address?.trim()) lines.push(...wrapCentered(r.shop.address.trim(), width));
  if (r.shop?.phone?.trim()) lines.push(center(`Tel: ${r.shop.phone.trim()}`, width));
  lines.push(center('SALES RECEIPT', width));
  lines.push(rule);
  lines.push(leftRight('Receipt', r.receiptNo, width));
  lines.push(leftRight('Date', formatDateTime(r.createdAt), width));
  lines.push(leftRight('Served by', r.cashierName, width));
  lines.push(rule);

  for (const item of r.items) {
    lines.push(item.productName.slice(0, width));
    lines.push(
      leftRight(
        `  ${r.byCount ? Math.round(item.grams / 1000) : formatKg(item.grams)} ${r.byCount ? 'x' : 'kg x'} ${formatMoney(item.pricePerKgCents)}`,
        formatMoney(item.amountCents),
        width,
      ),
    );
  }

  lines.push(rule);
  lines.push(leftRight('TOTAL (KES)', formatMoney(r.totalCents), width));
  lines.push(leftRight('Paid by', PAYMENT_LABEL[r.paymentMethod], width));
  if (r.paymentMethod === 'CASH' && r.cashGivenCents != null) {
    lines.push(leftRight('Cash given', formatMoney(r.cashGivenCents), width));
    lines.push(leftRight('Change', formatMoney(r.changeCents ?? 0), width));
  }
  if (r.paymentRef) lines.push(leftRight('Ref', r.paymentRef.slice(0, 20), width));
  if (r.paymentMethod === 'CREDIT') {
    lines.push(center('** NOT PAID - ON CREDIT **', width));
    if (r.customerName) lines.push(leftRight('Customer', r.customerName, width));
    if (r.balanceCents != null) lines.push(leftRight('Total owed', formatMoney(r.balanceCents), width));
  }
  lines.push(rule);
  lines.push(center(r.shop?.footer?.trim() || DEFAULT_FOOTER, width));
  return lines;
}

export function receiptText(r: Receipt, width: number = WIDTH_58MM): string {
  return buildReceiptLines(r, width).join('\n');
}

/** Receipt numbers are "<device code>-<counter>", e.g. D1-000123. Never clash across offline phones. */
export function makeReceiptNo(deviceCode: string, counter: number): string {
  return `${deviceCode}-${String(counter).padStart(6, '0')}`;
}
