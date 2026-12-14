import { tracksStock } from '../common/shop-type';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ExpenseCategory, MovementType, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { CreateExpenseDto, ExpensesQueryDto } from './expenses.dto';
import { inBranch, mainBranchId, resolveBranch } from '../common/branch-scope';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  /** Records an expense. Safe to repeat with the same id. A stock purchase also adds the kg to stock. */
  async create(actor: AuthUser, dto: CreateExpenseDto): Promise<{ status: 'created' | 'duplicate'; id: string }> {
    const businessId = requireBusinessId(actor);

    const existing = await this.prisma.expense.findUnique({ where: { id: dto.id }, select: { businessId: true } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Expense id already used');
      return { status: 'duplicate', id: dto.id };
    }

    const isPurchase = dto.category === ExpenseCategory.STOCK_PURCHASE;
    if (isPurchase && actor.role !== Role.OWNER) throw new BadRequestException('Only the owner records stock purchases');
    if (!isPurchase && (dto.productId || dto.kg)) throw new BadRequestException('Product and kg only apply to stock purchases');
    if (!!dto.productId !== !!dto.kg) throw new BadRequestException('For a stock purchase, give both the product and the kg');

    if (dto.productId) {
      const product = await this.prisma.product.findFirst({ where: { id: dto.productId, businessId, deletedAt: null }, select: { id: true } });
      if (!product) throw new BadRequestException('Unknown product');
    }

    const createdAt = dto.createdAt ? new Date(dto.createdAt) : new Date();
    if (createdAt.getTime() > Date.now() + ONE_DAY_MS) {
      throw new BadRequestException("Expense time is in the future. Check the phone's clock.");
    }

    const branchId = (await resolveBranch(this.prisma, actor, businessId, dto.branchId)) ?? (await mainBranchId(this.prisma, businessId));

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.expense.create({
          data: {
            id: dto.id,
            businessId,
            branchId,
            createdById: actor.id,
            category: dto.category,
            description: dto.description?.trim() || null,
            amount: dto.amount,
            paidFromCash: dto.paidFromCash ?? true,
            productId: dto.productId ?? null,
            kg: dto.kg ?? null,
            createdAt,
          },
        });
        const shop = await tx.business.findUnique({ where: { id: businessId }, select: { shopType: true } });
        if (dto.productId && dto.kg && (!shop || tracksStock(shop.shopType))) {
          await tx.stockMovement.create({
            data: {
              businessId,
              branchId,
              productId: dto.productId,
              type: MovementType.RESTOCK,
              kg: dto.kg,
              note: `Purchase${dto.description ? `: ${dto.description.trim()}` : ''}`,
              createdById: actor.id,
              createdAt,
            },
          });
        }
        await audit(tx, {
          businessId,
          userId: actor.id,
          action: 'expense.create',
          entity: 'expense',
          entityId: dto.id,
          meta: { category: dto.category, amount: dto.amount },
        });
      });
    } catch (e) {
      if (isUniqueViolation(e)) return { status: 'duplicate', id: dto.id };
      throw e;
    }
    return { status: 'created', id: dto.id };
  }

  async list(actor: AuthUser, q: ExpensesQueryDto) {
    const businessId = requireBusinessId(actor);
    const branch = await resolveBranch(this.prisma, actor, businessId, q.branchId);
    const where: Prisma.ExpenseWhereInput = {
      businessId,
      ...(branch ? inBranch(branch, await mainBranchId(this.prisma, businessId)) : {}),
      ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lt: new Date(q.to) } : {}) } } : {}),
    };
    return this.prisma.expense.findMany({
      where,
      include: { createdBy: { select: { name: true } }, product: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: q.limit ?? 200,
    });
  }
}
