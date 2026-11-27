import { Prisma } from '@prisma/client';

/**
 * The arithmetic of counting the till at the end of the day.
 *   expected   = what you started with + cash sales + cash customers paid back - cash spent on expenses
 *   difference = what was counted - expected   (negative = money is missing, positive = extra money)
 */
export function closeFigures(i: {
  openingFloat: Prisma.Decimal.Value;
  cashSales: Prisma.Decimal.Value;
  cashPayments: Prisma.Decimal.Value;
  cashExpenses: Prisma.Decimal.Value;
  countedCash: Prisma.Decimal.Value;
}) {
  const expected = new Prisma.Decimal(i.openingFloat)
    .add(i.cashSales)
    .add(i.cashPayments)
    .sub(i.cashExpenses)
    .toDecimalPlaces(2);
  const difference = new Prisma.Decimal(i.countedCash).sub(expected).toDecimalPlaces(2);
  return { expected, difference };
}
