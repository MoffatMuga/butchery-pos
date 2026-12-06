import { inBranch, mainBranchId } from '../common/branch-scope';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BusinessStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { dayRange } from '../common/day-range';
import { subscriptionOf } from '../common/subscription';
import { DayRow, fillDays, periodRange, totalsOf } from './stats.logic';

const DEFAULT_DAYS = 30;
const D = (v: Prisma.Decimal | null | undefined) => (v ? v.toNumber() : 0);

interface SalesDayRow {
  day: string;
  sales: number;
  revenue: string;
}
interface ExpenseDayRow {
  day: string;
  total: string;
}
interface KgDayRow {
  day: string;
  kg: string;
}

@Injectable()
export class StatsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private get offset(): number {
    return Number(this.config.get('BUSINESS_TZ_OFFSET_MINUTES') ?? 180);
  }

  /**
   * Sales per day for one business, or for every business combined when businessId is null.
   * Days are the shop's local days, and days without sales come back as zeros.
   */
  async daily(businessId: string | null, daysInput?: number, branchId?: string) {
    const mainId = branchId && businessId ? await mainBranchId(this.prisma, businessId) : null;
    const isMain = !!branchId && branchId === mainId;
    const days = Math.min(Math.max(daysInput ?? DEFAULT_DAYS, 1), 180);
    const offset = this.offset;
    const { start, end, fromDate, toDate } = periodRange(days, offset);

    let business: { id: string; name: string; status: BusinessStatus } | null = null;
    if (businessId) {
      business = await this.prisma.business.findUnique({
        where: { id: businessId },
        select: { id: true, name: true, status: true },
      });
      if (!business) throw new NotFoundException('Business not found');
    }

    // The instants go in as text and are cast to timestamp: Prisma stores times as UTC without a zone,
    // and this avoids depending on the database session's time zone.
    const startIso = start.toISOString();
    const endIso = end.toISOString();
    // A whole number of minutes from our own config, so it is safe to write straight into the SQL
    const offsetSql = Prisma.raw(String(Math.trunc(Number.isFinite(offset) ? offset : 180)));
    const salesBranch = branchId ? (isMain ? Prisma.sql` AND (s."branchId" = ${branchId} OR s."branchId" IS NULL)` : Prisma.sql` AND s."branchId" = ${branchId}`) : Prisma.empty;
    const expenseBranch = branchId ? (isMain ? Prisma.sql` AND (e."branchId" = ${branchId} OR e."branchId" IS NULL)` : Prisma.sql` AND e."branchId" = ${branchId}`) : Prisma.empty;
    const salesFilter = businessId ? Prisma.sql`AND s."businessId" = ${businessId}${salesBranch}` : Prisma.empty;

    const expenseFilter = businessId ? Prisma.sql`AND e."businessId" = ${businessId}${expenseBranch}` : Prisma.empty;

    const [salesRows, kgRows, expenseRows] = await Promise.all([
      this.prisma.$queryRaw<SalesDayRow[]>(Prisma.sql`
        SELECT to_char(s."createdAt" + (${offsetSql} * interval '1 minute'), 'YYYY-MM-DD') AS day,
               COUNT(*)::int AS sales,
               COALESCE(SUM(s."total"), 0)::text AS revenue
        FROM "sales" s
        WHERE s."createdAt" >= ${startIso}::text::timestamp AND s."createdAt" < ${endIso}::text::timestamp ${salesFilter}
        GROUP BY 1
      `),
      this.prisma.$queryRaw<KgDayRow[]>(Prisma.sql`
        SELECT to_char(s."createdAt" + (${offsetSql} * interval '1 minute'), 'YYYY-MM-DD') AS day,
               COALESCE(SUM(si."weightKg"), 0)::text AS kg
        FROM "sale_items" si
        JOIN "sales" s ON s."id" = si."saleId"
        WHERE s."createdAt" >= ${startIso}::text::timestamp AND s."createdAt" < ${endIso}::text::timestamp ${salesFilter}
        GROUP BY 1
      `),
      this.prisma.$queryRaw<ExpenseDayRow[]>(Prisma.sql`
        SELECT to_char(e."createdAt" + (${offsetSql} * interval '1 minute'), 'YYYY-MM-DD') AS day,
               COALESCE(SUM(e."amount"), 0)::text AS total
        FROM "expenses" e
        WHERE e."createdAt" >= ${startIso}::text::timestamp AND e."createdAt" < ${endIso}::text::timestamp ${expenseFilter}
        GROUP BY 1
      `),
    ]);

    const kgByDay = new Map(kgRows.map((r) => [r.day, Number(r.kg)]));
    const expensesByDay = new Map(expenseRows.map((r) => [r.day, Number(r.total)]));
    // A day with expenses but no sales still needs a row, or its cost would vanish from the graph
    const salesByDay = new Map(salesRows.map((r) => [r.day, r]));
    const allDays = new Set([...salesByDay.keys(), ...expensesByDay.keys()]);
    const rows: Partial<DayRow>[] = [...allDays].map((day) => ({
      date: day,
      revenue: Number(salesByDay.get(day)?.revenue ?? 0),
      salesCount: Number(salesByDay.get(day)?.sales ?? 0),
      soldKg: kgByDay.get(day) ?? 0,
      expenses: expensesByDay.get(day) ?? 0,
    }));
    const daily = fillDays(fromDate, days, rows);

    const saleWhere: Prisma.SaleWhereInput = { createdAt: { gte: start, lt: end }, ...(businessId ? { businessId } : {}), ...inBranch(branchId, mainId) };

    const [topItems, byBusinessRaw] = await Promise.all([
      this.prisma.saleItem.groupBy({
        by: ['productId'],
        where: { sale: saleWhere },
        _sum: { weightKg: true, amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 10,
      }),
      this.prisma.sale.groupBy({
        by: ['businessId'],
        where: saleWhere,
        _sum: { total: true },
        _count: true,
      }),
    ]);

    const products = await this.prisma.product.findMany({
      where: { id: { in: topItems.map((t) => t.productId) } },
      select: { id: true, name: true, business: { select: { name: true } } },
    });
    const productById = new Map(products.map((p) => [p.id, p]));

    const businessNames = await this.prisma.business.findMany({
      where: { id: { in: businessId ? [] : byBusinessRaw.map((b) => b.businessId) } },
      select: { id: true, name: true, status: true },
    });
    const businessById = new Map(businessNames.map((b) => [b.id, b]));

    return {
      business,
      days,
      from: fromDate,
      to: toDate,
      totals: totalsOf(daily),
      daily,
      topProducts: topItems.map((t) => ({
        productId: t.productId,
        name: productById.get(t.productId)?.name ?? 'Unknown',
        // Only meaningful when looking at all businesses at once, so the same product name in two shops is clear
        businessName: businessId ? null : (productById.get(t.productId)?.business.name ?? null),
        soldKg: D(t._sum.weightKg),
        revenue: D(t._sum.amount),
      })),
      byBusiness: byBusinessRaw
        .filter(() => !businessId)
        .map((b) => ({
          businessId: b.businessId,
          name: businessById.get(b.businessId)?.name ?? 'Unknown',
          status: businessById.get(b.businessId)?.status ?? BusinessStatus.ACTIVE,
          revenue: D(b._sum.total),
          salesCount: b._count,
        }))
        .sort((a, b) => b.revenue - a.revenue),
    };
  }

  /** The super admin's landing page: platform totals and one line per business. */
  /**
   * How the platform itself is doing: money received for subscriptions, and how many shops are
   *  - active (paid up, or on a free plan you gave them),
   *  - on trial,
   *  - not active (past their end date, including the grace week).
   */
  async subscriptions() {
    const offset = this.offset;
    const now = new Date();
    const [businesses, payments] = await Promise.all([
      this.prisma.business.findMany({ select: { id: true, trialEndsAt: true, paidUntil: true } }),
      this.prisma.subscriptionPayment.findMany({
        orderBy: { createdAt: 'desc' },
        include: { business: { select: { id: true, name: true } } },
      }),
    ]);

    const counts = { ACTIVE: 0, UNLIMITED: 0, TRIAL: 0, GRACE: 0, EXPIRED: 0 };
    for (const b of businesses) counts[subscriptionOf(b, now).state] += 1;
    const total = businesses.length;
    const active = counts.ACTIVE + counts.UNLIMITED;
    const notActive = counts.GRACE + counts.EXPIRED;

    // months in the shop's local time
    const monthKey = (d: Date) => new Date(d.getTime() + offset * 60_000).toISOString().slice(0, 7);
    const thisMonth = monthKey(now);
    const round2 = (n: number) => Math.round(n * 100) / 100;
    let revenueTotal = 0;
    let revenueThisMonth = 0;
    const byMonth = new Map<string, number>();
    for (const p of payments) {
      const amt = p.amount.toNumber();
      revenueTotal += amt;
      const k = monthKey(p.createdAt);
      if (k === thisMonth) revenueThisMonth += amt;
      byMonth.set(k, (byMonth.get(k) ?? 0) + amt);
    }
    // the last 6 months, oldest first, including months with nothing
    const months: { month: string; revenue: number }[] = [];
    const cursor = new Date(now.getTime() + offset * 60_000);
    cursor.setUTCDate(1);
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - i, 1));
      const k = d.toISOString().slice(0, 7);
      months.push({ month: k, revenue: round2(byMonth.get(k) ?? 0) });
    }

    return {
      shops: {
        total,
        active,
        paying: counts.ACTIVE,
        freePlan: counts.UNLIMITED,
        trial: counts.TRIAL,
        grace: counts.GRACE,
        expired: counts.EXPIRED,
        notActive,
        activePercent: total ? Math.round((active / total) * 100) : 0,
      },
      revenue: { total: round2(revenueTotal), thisMonth: round2(revenueThisMonth), months },
      recent: payments.slice(0, 8).map((p) => ({
        id: p.id,
        businessId: p.business.id,
        businessName: p.business.name,
        amount: p.amount.toNumber(),
        days: p.days,
        method: p.method,
        reference: p.reference,
        createdAt: p.createdAt,
      })),
    };
  }

  async overview() {
    const offset = this.offset;
    const today = dayRange(undefined, offset);
    const month = periodRange(30, offset);

    const [businesses, todayByBiz, monthByBiz, lastSale] = await Promise.all([
      this.prisma.business.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          users: { where: { role: Role.OWNER }, select: { name: true, phone: true }, take: 1 },
          _count: { select: { users: true, products: true } },
        },
      }),
      this.prisma.sale.groupBy({
        by: ['businessId'],
        where: { createdAt: { gte: today.start, lt: today.end } },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.sale.groupBy({
        by: ['businessId'],
        where: { createdAt: { gte: month.start, lt: month.end } },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.sale.groupBy({ by: ['businessId'], _max: { createdAt: true } }),
    ]);

    const todayMap = new Map(todayByBiz.map((r) => [r.businessId, r]));
    const monthMap = new Map(monthByBiz.map((r) => [r.businessId, r]));
    const lastMap = new Map(lastSale.map((r) => [r.businessId, r._max.createdAt]));

    const rows = businesses.map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      createdAt: b.createdAt,
      owner: b.users[0] ?? null,
      userCount: b._count.users,
      productCount: b._count.products,
      todayRevenue: D(todayMap.get(b.id)?._sum.total),
      todaySales: todayMap.get(b.id)?._count ?? 0,
      last30Revenue: D(monthMap.get(b.id)?._sum.total),
      last30Sales: monthMap.get(b.id)?._count ?? 0,
      lastSaleAt: lastMap.get(b.id) ?? null,
    }));

    const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
    const round2 = (n: number) => Math.round(n * 100) / 100;

    return {
      businesses: {
        total: rows.length,
        active: rows.filter((r) => r.status === BusinessStatus.ACTIVE).length,
        suspended: rows.filter((r) => r.status === BusinessStatus.SUSPENDED).length,
      },
      today: { revenue: round2(sum((r) => r.todayRevenue)), salesCount: sum((r) => r.todaySales) },
      last30: { revenue: round2(sum((r) => r.last30Revenue)), salesCount: sum((r) => r.last30Sales) },
      rows,
    };
  }
}
