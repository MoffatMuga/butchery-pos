import { DISPLAY_TZ, fmtMoney, fmtQty, PAYMENT_LABEL } from './format';
import type { SaleListItem } from './types';

const W = 32; // 58mm paper
const ctr = (t: string) => ' '.repeat(Math.max(0, Math.floor((W - t.length) / 2))) + t.slice(0, W);
const lr = (a: string, b: string) => (a.length + b.length + 1 > W ? a.slice(0, Math.max(1, W - b.length - 1)) + ' ' + b : a + ' '.repeat(W - a.length - b.length) + b);

export interface ReceiptShop {
  name: string;
  phone: string | null;
  address: string | null;
  footer: string | null;
}

export type SaleForReceipt = SaleListItem & { cashGiven?: number | string | null; changeGiven?: number | string | null };

/** A saved sale as the same plain-text receipt the Sell screen prints, so a reprint matches the original */
export function saleReceiptText(s: SaleForReceipt, shop: ReceiptShop, byCount: boolean): string {
  const out: string[] = [ctr(shop.name.toUpperCase())];
  if (shop.phone) out.push(ctr(shop.phone));
  if (shop.address) out.push(ctr(shop.address));
  const when = new Date(s.createdAt).toLocaleString('en-GB', { timeZone: DISPLAY_TZ, hour12: false, dateStyle: 'medium', timeStyle: 'short' });
  out.push('-'.repeat(W), `Receipt: ${s.receiptNo}`, `Date: ${when}`, `Served by: ${s.cashier.name}`, '-'.repeat(W));
  for (const i of s.items) {
    out.push(i.productName.slice(0, W));
    out.push(lr(`  ${fmtQty(i.weightKg, byCount)} x ${fmtMoney(i.pricePerKg)}`, fmtMoney(i.amount)));
  }
  const label = PAYMENT_LABEL[s.paymentMethod] ?? s.paymentMethod;
  out.push('-'.repeat(W), lr('TOTAL', `KES ${fmtMoney(s.total)}`), `Paid: ${label}${s.paymentRef ? ' ' + s.paymentRef : ''}`);
  if (s.paymentMethod === 'CREDIT' && s.customer) out.push(`Customer: ${s.customer.name}`);
  const given = s.cashGiven != null ? Number(s.cashGiven) : null;
  if (s.paymentMethod === 'CASH' && given !== null && !Number.isNaN(given)) {
    out.push(lr('Cash given', fmtMoney(given)), lr('Change', fmtMoney(s.changeGiven != null ? Number(s.changeGiven) : given - s.total)));
  }
  out.push('-'.repeat(W), ctr(shop.footer?.trim() || 'Thank you, karibu tena!'));
  return out.join('\n');
}
