import { inBranch, mainBranchId } from '../common/branch-scope';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, ShopType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { dayRange } from '../common/day-range';
import { sellByCount, tracksStock } from '../common/shop-type';
import { StatementSale, daysBetween, localParts, methodGroup, totalsOf } from './reports.logic';

const MAX_DAYS = 366;
const D = (v: Prisma.Decimal | null | undefined) => (v ? v.toNumber() : 0);

export interface Statement {
  business: { name: string; phone: string | null; address: string | null; shopType: ShopType };
  byCount: boolean;
  tracksStock: boolean;
  from: string;
  to: string;
  days: number;
  generatedAt: string;
  totals: ReturnType<typeof totalsOf>;
  expensesTotal: number;
  expensesByCategory: { category: string; total: number }[];
  paymentsReceived: { total: number; cash: number; mpesa: number };
  byItem: { name: string; qty: number; amount: number }[];
  byCashier: { name: string; count: number; total: number }[];
  closes: { date: string; cashier: string; expected: number; counted: number; difference: number }[];
  creditOwed: { name: string; phone: string | null; owed: number }[];
  sales: StatementSale[];
}

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private get offset(): number {
    return Number(this.config.get('BUSINESS_TZ_OFFSET_MINUTES') ?? 180);
  }

  async statement(businessId: string, from: string, to: string, branchId?: string): Promise<Statement> {
    const mainId = branchId ? await mainBranchId(this.prisma, businessId) : null;
    const bw = inBranch(branchId, mainId);
    const branch = branchId ? await this.prisma.branch.findUnique({ where: { id: branchId }, select: { name: true } }) : null;
    let start: Date;
    let end: Date;
    try {
      start = dayRange(from, this.offset).start;
      end = dayRange(to, this.offset).end;
    } catch {
      throw new BadRequestException('Dates must look like 2026-11-30.');
    }
    const days = daysBetween(from, to);
    if (days < 1) throw new BadRequestException('The end date cannot be before the start date.');
    if (days > MAX_DAYS) throw new BadRequestException('Pick a period of one year or less.');

    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { name: true, phone: true, address: true, shopType: true },
    });
    if (!business) throw new NotFoundException('Business not found');

    const when = { gte: start, lt: end };
    const [sales, expenses, payments, closes] = await Promise.all([
      this.prisma.sale.findMany({
        where: { businessId, createdAt: when, ...bw },
        orderBy: { createdAt: 'asc' },
        include: { items: true, cashier: { select: { name: true } }, customer: { select: { name: true } } },
      }),
      this.prisma.expense.findMany({ where: { businessId, createdAt: when, ...bw }, select: { category: true, amount: true } }),
      this.prisma.customerPayment.findMany({ where: { businessId, createdAt: when }, select: { amount: true, method: true } }),
      this.prisma.dayClose.findMany({
        where: { businessId, date: { gte: from, lte: to } },
        orderBy: [{ date: 'asc' }],
        include: { cashier: { select: { name: true } } },
      }),
    ]);

    const byCount = sellByCount(business.shopType);
    const rows: StatementSale[] = sales.map((s) => {
      const lp = localParts(s.createdAt, this.offset);
      return {
        at: `${lp.date} ${lp.time}`,
        date: lp.date,
        receiptNo: s.receiptNo,
        cashier: s.cashier.name,
        items: s.items.map((i) => `${i.productName} ${byCount ? Math.round(D(i.weightKg)) : D(i.weightKg).toFixed(3) + ' kg'}`).join(', '),
        method: methodGroup(s.paymentMethod),
        customer: s.customer?.name ?? null,
        total: D(s.total),
      };
    });

    const itemMap = new Map<string, { qty: number; amount: number }>();
    for (const s of sales) {
      for (const i of s.items) {
        const cur = itemMap.get(i.productName) ?? { qty: 0, amount: 0 };
        cur.qty += D(i.weightKg);
        cur.amount += D(i.amount);
        itemMap.set(i.productName, cur);
      }
    }
    const cashierMap = new Map<string, { count: number; total: number }>();
    for (const s of sales) {
      const cur = cashierMap.get(s.cashier.name) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += D(s.total);
      cashierMap.set(s.cashier.name, cur);
    }
    const catMap = new Map<string, number>();
    for (const e of expenses) catMap.set(e.category, (catMap.get(e.category) ?? 0) + D(e.amount));

    const paid = { total: 0, cash: 0, mpesa: 0 };
    for (const p of payments) {
      const a = D(p.amount);
      paid.total += a;
      if (p.method === 'CASH') paid.cash += a;
      else if (p.method !== 'CREDIT') paid.mpesa += a;
    }

    // Who owes the shop right now (all time, not just this period)
    const [creditSales, creditPaid, customers] = await Promise.all([
      this.prisma.sale.groupBy({ by: ['customerId'], where: { businessId, paymentMethod: 'CREDIT', customerId: { not: null } }, _sum: { total: true } }),
      this.prisma.customerPayment.groupBy({ by: ['customerId'], where: { businessId }, _sum: { amount: true } }),
      this.prisma.customer.findMany({ where: { businessId }, select: { id: true, name: true, phone: true } }),
    ]);
    const paidBy = new Map(creditPaid.map((p) => [p.customerId, D(p._sum.amount)]));
    const byId = new Map(customers.map((c) => [c.id, c]));
    const owed = creditSales
      .map((c) => ({ id: c.customerId as string, owed: D(c._sum.total) - (paidBy.get(c.customerId as string) ?? 0) }))
      .filter((c) => c.owed > 0.004)
      .map((c) => ({ name: byId.get(c.id)?.name ?? 'Unknown', phone: byId.get(c.id)?.phone ?? null, owed: c.owed }))
      .sort((a, b) => b.owed - a.owed);

    return {
      business: branch ? { ...business, name: `${business.name} · ${branch.name}` } : business,
      byCount,
      tracksStock: tracksStock(business.shopType),
      from,
      to,
      days,
      generatedAt: new Date().toISOString(),
      totals: totalsOf(rows),
      expensesTotal: expenses.reduce((a, e) => a + D(e.amount), 0),
      expensesByCategory: [...catMap].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total),
      paymentsReceived: paid,
      byItem: [...itemMap].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.amount - a.amount),
      byCashier: [...cashierMap].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total),
      closes: closes.map((c) => ({ date: c.date, cashier: c.cashier.name, expected: D(c.expectedCash), counted: D(c.countedCash), difference: D(c.difference) })),
      creditOwed: owed,
      sales: rows,
    };
  }
}
