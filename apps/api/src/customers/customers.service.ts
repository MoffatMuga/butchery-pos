import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { CreateCustomerDto, CustomerPaymentDto } from './customers.dto';

const num = (v: Prisma.Decimal | null | undefined) => (v ? v.toNumber() : 0);
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  /** Adds a customer. Safe to repeat: the same id twice just says "duplicate". */
  async create(actor: AuthUser, dto: CreateCustomerDto): Promise<{ status: 'created' | 'duplicate'; id: string }> {
    const businessId = requireBusinessId(actor);
    const existing = await this.prisma.customer.findUnique({ where: { id: dto.id }, select: { businessId: true } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Customer id already used');
      return { status: 'duplicate', id: dto.id };
    }
    try {
      await this.prisma.customer.create({
        data: { id: dto.id, businessId, name: dto.name, phone: dto.phone?.trim() || null },
      });
    } catch (e) {
      if (isUniqueViolation(e)) return { status: 'duplicate', id: dto.id };
      throw e;
    }
    return { status: 'created', id: dto.id };
  }

  /** Every customer with what they owe right now (credit sales minus payments). */
  async list(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    const [customers, credit, paid] = await Promise.all([
      this.prisma.customer.findMany({ where: { businessId }, orderBy: { name: 'asc' } }),
      this.prisma.sale.groupBy({
        by: ['customerId'],
        where: { businessId, paymentMethod: PaymentMethod.CREDIT, customerId: { not: null } },
        _sum: { total: true },
        _max: { createdAt: true },
      }),
      this.prisma.customerPayment.groupBy({
        by: ['customerId'],
        where: { businessId },
        _sum: { amount: true },
        _max: { createdAt: true },
      }),
    ]);
    const creditBy = new Map(credit.map((c) => [c.customerId, c]));
    const paidBy = new Map(paid.map((c) => [c.customerId, c]));

    return customers.map((c) => {
      const cr = creditBy.get(c.id);
      const pd = paidBy.get(c.id);
      const creditTotal = num(cr?._sum.total);
      const paidTotal = num(pd?._sum.amount);
      const lastTimes = [cr?._max.createdAt, pd?._max.createdAt].filter((d): d is Date => !!d);
      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        createdAt: c.createdAt,
        creditTotal,
        paidTotal,
        owed: Math.round((creditTotal - paidTotal) * 100) / 100,
        lastActivityAt: lastTimes.length ? new Date(Math.max(...lastTimes.map((d) => d.getTime()))) : null,
      };
    });
  }

  /** One customer with every credit sale and payment, oldest first, with a running balance. */
  async statement(actor: AuthUser, id: string) {
    const businessId = requireBusinessId(actor);
    const customer = await this.prisma.customer.findFirst({ where: { id, businessId } });
    if (!customer) throw new NotFoundException('Customer not found');

    const [sales, payments] = await Promise.all([
      this.prisma.sale.findMany({
        where: { businessId, customerId: id, paymentMethod: PaymentMethod.CREDIT },
        include: { items: { select: { productName: true, weightKg: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.customerPayment.findMany({
        where: { businessId, customerId: id },
        include: { createdBy: { select: { name: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const entries = [
      ...sales.map((s) => ({
        type: 'SALE' as const,
        id: s.id,
        at: s.createdAt,
        amount: num(s.total),
        label: s.receiptNo,
        detail: s.items.map((i) => `${i.productName} ${num(i.weightKg)}kg`).join(', '),
      })),
      ...payments.map((p) => ({
        type: 'PAYMENT' as const,
        id: p.id,
        at: p.createdAt,
        amount: -num(p.amount),
        label: p.method === PaymentMethod.CASH ? 'Cash' : 'M-Pesa',
        detail: [p.ref, p.createdBy.name].filter(Boolean).join(' · '),
      })),
    ].sort((a, b) => a.at.getTime() - b.at.getTime());

    let running = 0;
    const withBalance = entries.map((e) => {
      running = Math.round((running + e.amount) * 100) / 100;
      return { ...e, balance: running };
    });

    return {
      customer: { id: customer.id, name: customer.name, phone: customer.phone, createdAt: customer.createdAt },
      owed: running,
      entries: withBalance.reverse(), // newest first for reading
    };
  }

  /** Records a payment towards what a customer owes. Safe to repeat with the same id. */
  async addPayment(actor: AuthUser, dto: CustomerPaymentDto): Promise<{ status: 'created' | 'duplicate'; id: string }> {
    const businessId = requireBusinessId(actor);

    const existing = await this.prisma.customerPayment.findUnique({ where: { id: dto.id }, select: { businessId: true } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Payment id already used');
      return { status: 'duplicate', id: dto.id };
    }

    const customer = await this.prisma.customer.findFirst({ where: { id: dto.customerId, businessId }, select: { id: true } });
    if (!customer) throw new BadRequestException('Unknown customer. Sync the customer first.');

    const createdAt = dto.createdAt ? new Date(dto.createdAt) : new Date();
    if (createdAt.getTime() > Date.now() + ONE_DAY_MS) {
      throw new BadRequestException("Payment time is in the future. Check the phone's clock.");
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.customerPayment.create({
          data: {
            id: dto.id,
            businessId,
            customerId: dto.customerId,
            amount: dto.amount,
            method: dto.method,
            ref: dto.ref?.trim() || null,
            createdById: actor.id,
            createdAt,
          },
        });
        await audit(tx, {
          businessId,
          userId: actor.id,
          action: 'customer.payment',
          entity: 'customer',
          entityId: dto.customerId,
          meta: { amount: dto.amount, method: dto.method },
        });
      });
    } catch (e) {
      if (isUniqueViolation(e)) return { status: 'duplicate', id: dto.id };
      throw e;
    }
    return { status: 'created', id: dto.id };
  }
}
