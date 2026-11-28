import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { CreateProductDto, UpdateProductDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  /** Employees only ever see active products. Owners can ask for everything. */
  list(actor: AuthUser, includeInactive: boolean) {
    const businessId = requireBusinessId(actor);
    const all = includeInactive && actor.role === Role.OWNER;
    return this.prisma.product.findMany({
      where: { businessId, ...(all ? {} : { active: true }) },
      orderBy: { name: 'asc' },
    });
  }

  async create(actor: AuthUser, dto: CreateProductDto) {
    const businessId = requireBusinessId(actor);
    try {
      const product = await this.prisma.product.create({
        data: { businessId, name: dto.name.trim().replace(/\s+/g, ' '), pricePerKg: dto.pricePerKg },
      });
      await audit(this.prisma, {
        businessId,
        userId: actor.id,
        action: 'product.create',
        entity: 'product',
        entityId: product.id,
        meta: { pricePerKg: dto.pricePerKg },
      });
      return product;
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('You already have a product with that name');
      throw e;
    }
  }

  async update(actor: AuthUser, id: string, dto: UpdateProductDto) {
    const businessId = requireBusinessId(actor);
    const existing = await this.prisma.product.findFirst({ where: { id, businessId } });
    if (!existing) throw new NotFoundException('Product not found');

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          pricePerKg: dto.pricePerKg,
          active: dto.active,
          // setting a real price on a starter item is what puts it on sale
          ...(dto.pricePerKg !== undefined && !existing.priceSet ? { priceSet: true, active: dto.active ?? true } : {}),
        },
      });
      await audit(this.prisma, {
        businessId,
        userId: actor.id,
        action: 'product.update',
        entity: 'product',
        entityId: id,
        meta: {
          priceFrom: existing.pricePerKg.toNumber(),
          priceTo: dto.pricePerKg ?? existing.pricePerKg.toNumber(),
          active: dto.active ?? existing.active,
        },
      });
      return product;
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('You already have a product with that name');
      throw e;
    }
  }
}
