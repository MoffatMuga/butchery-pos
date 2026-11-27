import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentMethod, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { closeFigures } from '../common/close-math';
import { dayRange } from '../common/day-range';
import { ClosesQueryDto, CreateDayCloseDto } from './closes.dto';

const D = (v: Prisma.Decimal | null | undefined) => v ?? new Prisma.Decimal(0);

@Injectable()
export class ClosesService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private get offset(): number {
    return Number(this.config.get('BUSINESS_TZ_OFFSET_MINUTES') ?? 180);
  }

  /**
   * Saves a cashier's day close. Safe to repeat with the same id. Closing the same day again replaces
   * the earlier close, so a cashier who miscounted can fix it.
   * The "expected" cash is worked out here from what the server has recorded for that cashier that day.
   */
  async create(actor: AuthUser, dto: CreateDayCloseDto) {
    const businessId = requireBusinessId(actor);

    const sameId = await this.prisma.dayClose.findUnique({ where: { id: dto.id } });
    if (sameId) {
      if (sameId.businessId !== businessId) throw new ConflictException('Close id already used');
      return this.view(sameId, 'duplicate');
    }

    let range: ReturnType<typeof dayRange>;
    try {
      range = dayRange(dto.date, this.offset);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    if (range.start.getTime() > Date.now() + 24 * 60 * 60 * 1000) throw new BadRequestException('You cannot close a day that has not started');

    const createdAt = dto.createdAt ? new Date(dto.createdAt) : new Date();
    const inDay = { gte: range.start, lt: range.end };
    const mine = { businessId, cashierId: actor.id, createdAt: inDay };

    const [cashSales, mpesaSales, creditSales, cashPayments, cashExpenses] = await Promise.all([
      this.prisma.sale.aggregate({ where: { ...mine, paymentMethod: PaymentMethod.CASH }, _sum: { total: true } }),
      this.prisma.sale.aggregate({ where: { ...mine, paymentMethod: { in: [PaymentMethod.MPESA, PaymentMethod.MPESA_MANUAL] } }, _sum: { total: true } }),
      this.prisma.sale.aggregate({ where: { ...mine, paymentMethod: PaymentMethod.CREDIT }, _sum: { total: true } }),
      this.prisma.customerPayment.aggregate({
        where: { businessId, createdById: actor.id, method: PaymentMethod.CASH, createdAt: inDay },
        _sum: { amount: true },
      }),
      this.prisma.expense.aggregate({
        where: { businessId, createdById: actor.id, paidFromCash: true, createdAt: inDay },
        _sum: { amount: true },
      }),
    ]);

    const { expected, difference } = closeFigures({
      openingFloat: dto.openingFloat,
      cashSales: D(cashSales._sum.total),
      cashPayments: D(cashPayments._sum.amount),
      cashExpenses: D(cashExpenses._sum.amount),
      countedCash: dto.countedCash,
    });

    const data = {
      id: dto.id,
      businessId,
      cashierId: actor.id,
      date: range.date,
      openingFloat: dto.openingFloat,
      countedCash: dto.countedCash,
      cashSales: D(cashSales._sum.total),
      cashPayments: D(cashPayments._sum.amount),
      cashExpenses: D(cashExpenses._sum.amount),
      expectedCash: expected,
      difference,
      mpesaSales: D(mpesaSales._sum.total),
      creditSales: D(creditSales._sum.total),
      note: dto.note?.trim() || null,
      createdAt,
    };

    try {
      const saved = await this.prisma.$transaction(async (tx) => {
        // One close per cashier per day: a newer close replaces the older one
        await tx.dayClose.deleteMany({ where: { businessId, cashierId: actor.id, date: range.date } });
        const row = await tx.dayClose.create({ data });
        await audit(tx, {
          businessId,
          userId: actor.id,
          action: 'day.close',
          entity: 'day_close',
          entityId: dto.id,
          meta: { date: range.date, counted: dto.countedCash, expected: expected.toNumber(), difference: difference.toNumber() },
        });
        return row;
      });
      return this.view(saved, 'created');
    } catch (e) {
      if (isUniqueViolation(e)) return this.view((await this.prisma.dayClose.findUniqueOrThrow({ where: { id: dto.id } })), 'duplicate');
      throw e;
    }
  }

  private view(c: Prisma.DayCloseGetPayload<object>, status: 'created' | 'duplicate') {
    return { status, id: c.id, date: c.date, expectedCash: c.expectedCash.toNumber(), difference: c.difference.toNumber() };
  }

  /** The owner's list: every close in a date range (default the last 30 days), newest first. */
  async list(actor: AuthUser, q: ClosesQueryDto) {
    const businessId = requireBusinessId(actor);
    const today = dayRange(undefined, this.offset).date;
    const from = q.from ?? dayRange(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), 0).date;
    const to = q.to ?? today;
    // dates are YYYY-MM-DD text, so comparing them as text is comparing them as dates
    const rows = await this.prisma.dayClose.findMany({
      where: { businessId, date: { gte: from, lte: to } },
      include: { cashier: { select: { name: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
    return rows;
  }
}
