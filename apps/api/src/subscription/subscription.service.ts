import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { subscriptionOf } from '../common/subscription';
import { demoPhones, mayAddBranch } from '../common/branch-plan';
import { monthlyPrice, quote } from '../common/plans';
import { BusinessesService } from '../businesses/businesses.service';
import { SubscriptionRequestDto } from './subscription.dto';

@Injectable()
export class SubscriptionService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private businesses: BusinessesService,
  ) {}

  private async branchCount(businessId: string): Promise<number> {
    return Math.max(1, await this.prisma.branch.count({ where: { businessId, active: true } }));
  }

  /** Everything the Subscription page needs: where the shop stands, what it would cost, and any request in progress. */
  async overview(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    const b = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { trialEndsAt: true, paidUntil: true } });
    const branches = await this.branchCount(businessId);
    const owners = await this.prisma.user.findMany({ where: { businessId, role: 'OWNER' }, select: { phone: true } });
    const canAddBranch = mayAddBranch(b, owners.map((o) => o.phone), demoPhones(this.config.get<string>('BRANCH_DEMO_PHONES')));
    const monthly = quote(branches, 'MONTHLY');
    const yearly = quote(branches, 'YEARLY');
    const requests = await this.prisma.subscriptionRequest.findMany({ where: { businessId }, orderBy: { createdAt: 'desc' }, take: 10 });
    return {
      subscription: subscriptionOf(b),
      canAddBranch,
      canAddStaff: canAddBranch,
      branches,
      monthly,
      yearly: { ...yearly, saves: monthlyPrice(branches) * 12 - yearly.amount },
      payTo: this.config.get<string>('PLATFORM_PAY_TO')?.trim() || null,
      requests: requests.map((r) => ({
        id: r.id,
        period: r.period,
        amount: r.amount.toNumber(),
        days: r.days,
        mpesaCode: r.mpesaCode,
        status: r.status,
        note: r.note,
        createdAt: r.createdAt,
      })),
    };
  }

  /** The owner says they paid. The amount comes from the server, never from the phone. */
  async request(actor: AuthUser, dto: SubscriptionRequestDto) {
    const businessId = requireBusinessId(actor);
    const open = await this.prisma.subscriptionRequest.findFirst({ where: { businessId, status: 'PENDING' }, select: { id: true } });
    if (open) throw new ConflictException('You already sent a payment that is waiting to be confirmed.');
    const branches = await this.branchCount(businessId);
    const q = quote(branches, dto.period);
    try {
      const r = await this.prisma.subscriptionRequest.create({
        data: { businessId, period: dto.period, branches, amount: q.amount, days: q.days, mpesaCode: dto.mpesaCode, createdById: actor.id },
      });
      await audit(this.prisma, { businessId, userId: actor.id, action: 'subscription.request', entity: 'subscription_request', entityId: r.id, meta: { period: dto.period, amount: q.amount } });
      return { id: r.id, status: r.status, amount: q.amount };
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('That M-Pesa code was already sent.');
      throw e;
    }
  }

  // ---- platform admin ----------------------------------------------------------

  pending() {
    return this.prisma.subscriptionRequest
      .findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' }, include: { business: { select: { id: true, name: true, location: true } } } })
      .then((rows) =>
        rows.map((r) => ({
          id: r.id,
          businessId: r.businessId,
          businessName: r.business.name,
          location: r.business.location,
          period: r.period,
          branches: r.branches,
          amount: r.amount.toNumber(),
          days: r.days,
          mpesaCode: r.mpesaCode,
          createdAt: r.createdAt,
        })),
      );
  }

  /** Adds the days (and records the payment for the revenue figures), then closes the request. */
  async confirm(id: string, adminId: string) {
    const r = await this.prisma.subscriptionRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Request not found');
    if (r.status !== 'PENDING') throw new BadRequestException('That request was already handled');
    // Claim it first so two clicks can never add the days twice
    const claimed = await this.prisma.subscriptionRequest.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'CONFIRMED', resolvedAt: new Date(), resolvedById: adminId } });
    if (claimed.count === 0) throw new BadRequestException('That request was already handled');
    try {
      await this.businesses.extend(r.businessId, { days: r.days, amount: r.amount.toNumber(), method: 'MPESA', reference: r.mpesaCode }, adminId);
    } catch (e) {
      await this.prisma.subscriptionRequest.update({ where: { id }, data: { status: 'PENDING', resolvedAt: null, resolvedById: null } });
      throw e;
    }
    return { ok: true };
  }

  async reject(id: string, adminId: string, note?: string) {
    const out = await this.prisma.subscriptionRequest.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'REJECTED', note: note?.trim() || null, resolvedAt: new Date(), resolvedById: adminId },
    });
    if (out.count === 0) throw new BadRequestException('That request was already handled');
    return { ok: true };
  }
}
