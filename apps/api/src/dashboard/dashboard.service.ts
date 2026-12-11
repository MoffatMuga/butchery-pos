import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { dayRange } from '../common/day-range';
import { inBranch, mainBranchId, resolveBranch } from '../common/branch-scope';

const ZERO = new Prisma.Decimal(0);
const D = (v: Prisma.Decimal | null | undefined) => v ?? ZERO;

@Injectable()
export class DashboardService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /**
   * The owner's view of one day: for every product, what the day started with,
   * what was added, sold and written off, and what is left. Plus revenue and
   * breakdowns by cashier and payment method, and alerts for things that look wrong.
   */
  async summary(actor: AuthUser, date?: string, requestedBranch?: string) {
    const businessId = requireBusinessId(actor);
    const branchId = await resolveBranch(this.prisma, actor, businessId, requestedBranch);
    const bw = inBranch(branchId, branchId ? await mainBranchId(this.prisma, businessId) : null);
    const offset = Number(this.config.get('BUSINESS_TZ_OFFSET_MINUTES') ?? 180);

    let range: ReturnType<typeof dayRange>;
    try {
      range = dayRange(date, offset);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    const { start, end } = range;
    const inRange = { gte: start, lt: end };

    const [products, before, moved, salesAgg, soldItems, byCashier, byPayment, expenseAgg, expenseRows, closeRows] = await Promise.all([
      this.prisma.product.findMany({ where: { businessId, deletedAt: null }, orderBy: { name: 'asc' } }),
      this.prisma.stockMovement.groupBy({
        by: ['productId'],
        where: { businessId, createdAt: { lt: start }, ...bw },
        _sum: { kg: true },
      }),
      this.prisma.stockMovement.groupBy({
        by: ['productId', 'type'],
        where: { businessId, createdAt: inRange, ...bw },
        _sum: { kg: true },
      }),
      this.prisma.sale.aggregate({
        where: { businessId, createdAt: inRange, ...bw },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.saleItem.groupBy({
        by: ['productId'],
        where: { sale: { businessId, createdAt: inRange, ...bw } },
        _sum: { weightKg: true, amount: true },
      }),
      this.prisma.sale.groupBy({
        by: ['cashierId'],
        where: { businessId, createdAt: inRange, ...bw },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.sale.groupBy({
        by: ['paymentMethod'],
        where: { businessId, createdAt: inRange, ...bw },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.expense.aggregate({ where: { businessId, createdAt: inRange, ...bw }, _sum: { amount: true } }),
      this.prisma.expense.findMany({
        where: { businessId, createdAt: inRange, ...bw },
        include: { createdBy: { select: { name: true } }, product: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.dayClose.findMany({
        where: { businessId, date: range.date },
        include: { cashier: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const cashiers = await this.prisma.user.findMany({
      where: { id: { in: byCashier.map((c) => c.cashierId) } },
      select: { id: true, name: true },
    });
    const cashierName = new Map(cashiers.map((c) => [c.id, c.name]));

    const startKg = new Map(before.map((b) => [b.productId, D(b._sum.kg)]));
    const revenueByProduct = new Map(soldItems.map((s) => [s.productId, D(s._sum.amount)]));

    const movedBy = (productId: string, type: MovementType) =>
      D(moved.find((m) => m.productId === productId && m.type === type)?._sum.kg);

    const rows = products.map((p) => {
      const start0 = startKg.get(p.id) ?? ZERO;
      const added = movedBy(p.id, MovementType.OPENING).add(movedBy(p.id, MovementType.RESTOCK));
      const sold = movedBy(p.id, MovementType.SALE).neg();
      const wastage = movedBy(p.id, MovementType.WASTAGE).neg();
      const adjustment = movedBy(p.id, MovementType.ADJUSTMENT);
      const closing = start0.add(added).sub(sold).sub(wastage).add(adjustment);
      return {
        productId: p.id,
        name: p.name,
        active: p.active,
        pricePerKg: p.pricePerKg,
        startKg: start0,
        addedKg: added,
        soldKg: sold,
        wastageKg: wastage,
        adjustmentKg: adjustment,
        closingKg: closing,
        revenue: revenueByProduct.get(p.id) ?? ZERO,
      };
    });

    const alerts: { type: string; productId: string; name: string; kg: Prisma.Decimal; message: string }[] = [];
    for (const r of rows) {
      if (r.closingKg.isNegative()) {
        alerts.push({
          type: 'NEGATIVE_STOCK',
          productId: r.productId,
          name: r.name,
          kg: r.closingKg,
          message: `${r.name}: more sold than was recorded. Check restocks or run a stock take.`,
        });
      }
      if (r.adjustmentKg.isNegative()) {
        alerts.push({
          type: 'STOCK_LOSS',
          productId: r.productId,
          name: r.name,
          kg: r.adjustmentKg,
          message: `${r.name}: ${r.adjustmentKg.abs().toString()} kg unaccounted for.`,
        });
      }
    }

    for (const c of closeRows) {
      if (!c.difference.isZero()) {
        alerts.push({
          type: c.difference.isNegative() ? 'CASH_SHORT' : 'CASH_OVER',
          productId: '',
          name: c.cashier.name,
          kg: ZERO,
          message: `${c.cashier.name}: till is ${c.difference.abs().toString()} ${c.difference.isNegative() ? 'short' : 'over'} (counted ${c.countedCash.toString()}, expected ${c.expectedCash.toString()}).`,
        });
      }
    }

    return {
      date: range.date,
      from: start,
      to: end,
      totals: {
        revenue: D(salesAgg._sum.total),
        salesCount: salesAgg._count,
        soldKg: rows.reduce((s, r) => s.add(r.soldKg), ZERO),
        expenses: D(expenseAgg._sum.amount),
        profit: D(salesAgg._sum.total).sub(D(expenseAgg._sum.amount)),
        unaccountedKg: rows.reduce((s, r) => (r.adjustmentKg.isNegative() ? s.add(r.adjustmentKg.abs()) : s), ZERO),
      },
      products: rows,
      byCashier: byCashier.map((c) => ({
        cashierId: c.cashierId,
        name: cashierName.get(c.cashierId) ?? 'Unknown',
        salesCount: c._count,
        revenue: D(c._sum.total),
      })),
      byPayment: byPayment.map((p) => ({
        paymentMethod: p.paymentMethod,
        salesCount: p._count,
        revenue: D(p._sum.total),
      })),
      expenses: expenseRows,
      closes: closeRows,
      alerts,
    };
  }
}
