import { Decimal } from '@prisma/client/runtime/library';

export interface ItemInput {
  productId: string;
  weightKg: number | string;
  pricePerKg: number | string;
  /**
   * Set when the customer asked for "KES 500 worth": the phone works out the grams, which can never
   * be exactly 500.00 in money. It is only accepted when it is within one gram's worth of weight x price,
   * so a phone can never make up an amount.
   */
  amount?: number | string;
}

export interface PricedLine {
  productId: string;
  weightKg: Decimal;
  pricePerKg: Decimal;
  amount: Decimal;
}

/**
 * The one place that turns "weight x price per kg" into money.
 * The server always recomputes amounts itself and never trusts a total sent by a phone.
 * Weight is kept to grams (3 dp), money to cents (2 dp), rounded half-up.
 */
export function priceLine(item: ItemInput): PricedLine {
  const weightKg = new Decimal(item.weightKg).toDecimalPlaces(3);
  const pricePerKg = new Decimal(item.pricePerKg).toDecimalPlaces(2);
  const computed = weightKg.mul(pricePerKg).toDecimalPlaces(2);
  let amount = computed;
  if (item.amount !== undefined && item.amount !== null) {
    const stated = new Decimal(item.amount).toDecimalPlaces(2);
    const oneGramWorth = pricePerKg.mul(0.001).add(0.01);
    if (stated.sub(computed).abs().lte(oneGramWorth)) amount = stated;
  }
  return { productId: item.productId, weightKg, pricePerKg, amount };
}

export function priceSale(items: ItemInput[]): { lines: PricedLine[]; total: Decimal } {
  const lines = items.map(priceLine);
  const total = lines.reduce((sum, l) => sum.add(l.amount), new Decimal(0));
  return { lines, total };
}
