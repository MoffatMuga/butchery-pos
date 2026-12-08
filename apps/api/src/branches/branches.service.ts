import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { demoPhones, mayAddBranch, NEED_PAID } from '../common/branch-plan';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit } from '../common/audit';
import { CreateBranchDto, UpdateBranchDto } from './branches.dto';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class BranchesService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  /** Adding or bringing back a branch beyond the first one needs a paid plan. */
  private async assertMayAdd(businessId: string) {
    const [business, owners] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { trialEndsAt: true, paidUntil: true } }),
      this.prisma.user.findMany({ where: { businessId, role: Role.OWNER }, select: { phone: true } }),
    ]);
    const ok = mayAddBranch(business, owners.map((o) => o.phone), demoPhones(this.config.get<string>('BRANCH_DEMO_PHONES')));
    if (!ok) throw new ForbiddenException(NEED_PAID);
  }

  /** A shop that signed up before branches existed gets its first branch the first time the list is opened. */
  private async ensureFirst(businessId: string) {
    const n = await this.prisma.branch.count({ where: { businessId } });
    if (n > 0) return;
    const b = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { location: true } });
    await this.prisma.branch.create({ data: { businessId, name: 'Main branch', location: b.location } });
  }

  /** Branches with how much each sold over the last 7 days. Older sales with no branch count towards the first branch. */
  async list(actor: AuthUser) {
    const businessId = requireBusinessId(actor);
    await this.ensureFirst(businessId);
    const branches = await this.prisma.branch.findMany({ where: { businessId }, orderBy: { createdAt: 'asc' } });
    const since = new Date(Date.now() - 7 * DAY_MS);
    const sums = await this.prisma.sale.groupBy({
      by: ['branchId'],
      where: { businessId, createdAt: { gte: since } },
      _sum: { total: true },
      _count: { _all: true },
    });
    const team = await this.prisma.user.groupBy({ by: ['branchId'], where: { businessId, active: true }, _count: { _all: true } });
    const first = branches[0]?.id;
    return branches.map((b) => {
      const mine = sums.filter((x) => x.branchId === b.id || (!x.branchId && b.id === first));
      return {
        id: b.id,
        name: b.name,
        location: b.location,
        active: b.active,
        sales7d: mine.reduce((a, x) => a + (x._sum.total?.toNumber() ?? 0), 0),
        count7d: mine.reduce((a, x) => a + x._count._all, 0),
        people: team.filter((x) => x.branchId === b.id || (!x.branchId && b.id === first)).reduce((a, x) => a + x._count._all, 0),
      };
    });
  }

  async create(actor: AuthUser, dto: CreateBranchDto) {
    const businessId = requireBusinessId(actor);
    await this.ensureFirst(businessId);
    await this.assertMayAdd(businessId);
    const b = await this.prisma.branch.create({ data: { businessId, name: dto.name, location: dto.location ?? null } });
    await audit(this.prisma, { businessId, userId: actor.id, action: 'branch.create', entity: 'branch', entityId: b.id });
    return b;
  }

  async update(actor: AuthUser, id: string, dto: UpdateBranchDto) {
    const businessId = requireBusinessId(actor);
    const b = await this.prisma.branch.findFirst({ where: { id, businessId } });
    if (!b) throw new NotFoundException('Branch not found');
    if (dto.active === true && !b.active) await this.assertMayAdd(businessId);
    if (dto.active === false && b.active) {
      const others = await this.prisma.branch.count({ where: { businessId, active: true, id: { not: id } } });
      if (others === 0) throw new BadRequestException('A shop needs at least one active branch');
    }
    // A removed branch closes for its cashiers: they cannot sign in until the owner moves them to another branch
    const out = await this.prisma.branch.update({ where: { id }, data: { name: dto.name, location: dto.location, active: dto.active } });
    await audit(this.prisma, { businessId, userId: actor.id, action: 'branch.update', entity: 'branch', entityId: id, meta: { active: dto.active ?? null } });
    return out;
  }
}
