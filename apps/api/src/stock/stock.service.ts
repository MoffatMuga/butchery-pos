import { tracksStock } from '../common/shop-type';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit } from '../common/audit';
import { CreateMovementDto, MovementsQueryDto, StockCountDto } from './stock.dto';

const ZERO = new Prisma.Decimal(0);

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  /** Remaining kg for every product, computed from the ledger. */
  async remaining(businessId: string, includeInactive = false) {
    const [products, sums] = await Promise.all([
      this.prisma.product.findMany({
        where: { businessId, ...(includeInactive ? {} : { active: true }) },
        orderBy: { name: 'asc' },
      }),
      this.prisma.stockMovement.groupBy({
        by: ['productId'],
        where: { businessId },
        _sum: { kg: true },
      }),
    ]);
    const byProduct = new Map(sums.map((s) => [s.productId, s._sum.kg ?? ZERO]));
    return products.map((p) => ({
      productId: p.id,
      name: p.name,
      pricePerKg: p.pricePerKg,
      active: p.active,
      remainingKg: byProduct.get(p.id) ?? ZERO,
    }));
  }

  getRemaining(actor: AuthUser) {
    return this.remaining(requireBusinessId(actor));
  }

  /** Laundry shops have no stock: restocking, wastage and stock takes make no sense for them. */
  private async assertTracksStock(businessId: string) {
    const shop = await this.prisma.business.findUnique({ where: { id: businessId }, select: { shopType: true } });
    if (shop && !tracksStock(shop.shopType)) throw new BadRequestException('Stock is not tracked for laundry shops.');
  }

  private async assertProduct(businessId: string, productId: string) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, businessId } });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async addMovement(actor: AuthUser, dto: CreateMovementDto) {
    const businessId = requireBusinessId(actor);
    await this.assertTracksStock(businessId);
    await this.assertProduct(businessId, dto.productId);

    let kg = new Prisma.Decimal(dto.kg);
    if (kg.isZero()) throw new BadRequestException('kg cannot be zero');
    if (dto.type !== 'ADJUSTMENT' && kg.isNegative()) {
      throw new BadRequestException('Enter a positive number of kg (use ADJUSTMENT for corrections)');
    }
    if (dto.type === 'WASTAGE') kg = kg.neg();

    const movement = await this.prisma.stockMovement.create({
      data: {
        businessId,
        productId: dto.productId,
        type: dto.type as MovementType,
        kg,
        note: dto.note,
        createdById: actor.id,
      },
    });
    await audit(this.prisma, {
      businessId,
      userId: actor.id,
      action: `stock.${dto.type.toLowerCase()}`,
      entity: 'stock_movement',
      entityId: movement.id,
      meta: { productId: dto.productId, kg: kg.toNumber() },
    });
    return movement;
  }

  /**
   * Stock take: the owner says how much is physically there, and the difference
   * to what the ledger expects is recorded as an ADJUSTMENT. A negative variance
   * is the "missing kgs" number.
   */
  async count(actor: AuthUser, dto: StockCountDto) {
    const businessId = requireBusinessId(actor);
    await this.assertTracksStock(businessId);
    const product = await this.assertProduct(businessId, dto.productId);

    const agg = await this.prisma.stockMovement.aggregate({
      where: { businessId, productId: dto.productId },
      _sum: { kg: true },
    });
    const expected = agg._sum.kg ?? ZERO;
    const counted = new Prisma.Decimal(dto.countedKg);
    const variance = counted.sub(expected);

    if (!variance.isZero()) {
      const movement = await this.prisma.stockMovement.create({
        data: {
          businessId,
          productId: dto.productId,
          type: MovementType.ADJUSTMENT,
          kg: variance,
          note: dto.note ?? `Stock take: expected ${expected.toString()} kg, counted ${counted.toString()} kg`,
          createdById: actor.id,
        },
      });
      await audit(this.prisma, {
        businessId,
        userId: actor.id,
        action: 'stock.count',
        entity: 'stock_movement',
        entityId: movement.id,
        meta: { productId: product.id, expectedKg: expected.toNumber(), countedKg: counted.toNumber() },
      });
    }

    return {
      productId: product.id,
      name: product.name,
      expectedKg: expected,
      countedKg: counted,
      varianceKg: variance,
    };
  }

  listMovements(actor: AuthUser, q: MovementsQueryDto) {
    const businessId = requireBusinessId(actor);
    return this.prisma.stockMovement.findMany({
      where: {
        businessId,
        productId: q.productId,
        createdAt: {
          gte: q.from ? new Date(q.from) : undefined,
          lte: q.to ? new Date(q.to) : undefined,
        },
      },
      include: {
        product: { select: { name: true } },
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: q.limit ?? 200,
    });
  }
}
