import { formatKg, formatMoney } from './money';

export interface ReceiptItem {
  productName: string;
  grams: number;
  pricePerKgCents: number;
  amountCents: number;
}

export interface Receipt {
  businessName: string;
  receiptNo: string;
  createdAt: string; // ISO
  cashierName: string;
  paymentMethod: 'CASH' | 'MPESA_MANUAL';
  paymentRef?: string | null;
  items: ReceiptItem[];
  totalCents: number;
}

/** 58mm thermal printers fit 32 characters per line, 80mm fits 48. */
export const WIDTH_58MM = 32;
export const WIDTH_80MM = 48;

const center = (text: string, width: number) => {
  const t = text.slice(0, width);
  return ' '.repeat(Math.max(0, Math.floor((width - t.length) / 2))) + t;
};

const leftRight = (left: string, right: string, width: number) => {
  const space = width - left.length - right.length;
  if (space >= 1) return left + ' '.repeat(space) + right;
  return left.slice(0, Math.max(1, width - right.length - 1)) + ' ' + right;
};

const PAYMENT_LABEL: Record<Receipt['paymentMethod'], string> = {
  CASH: 'Cash',
  MPESA_MANUAL: 'M-Pesa',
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
        `  ${formatKg(item.grams)} kg x ${formatMoney(item.pricePerKgCents)}`,
        formatMoney(item.amountCents),
        width,
      ),
    );
  }

  lines.push(rule);
  lines.push(leftRight('TOTAL (KES)', formatMoney(r.totalCents), width));
  lines.push(leftRight('Paid by', PAYMENT_LABEL[r.paymentMethod], width));
  if (r.paymentRef) lines.push(leftRight('Ref', r.paymentRef.slice(0, 20), width));
  lines.push(rule);
  lines.push(center('Thank you, karibu tena!', width));
  return lines;
}

export function receiptText(r: Receipt, width: number = WIDTH_58MM): string {
  return buildReceiptLines(r, width).join('\n');
}

/** Receipt numbers are "<device code>-<counter>", e.g. D1-000123. Never clash across offline phones. */
export function makeReceiptNo(deviceCode: string, counter: number): string {
  return `${deviceCode}-${String(counter).padStart(6, '0')}`;
}
