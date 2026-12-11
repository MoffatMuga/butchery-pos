import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { audit, isUniqueViolation } from '../common/audit';
import { CreateProductDto, UpdateProductDto } from './products.dto';
import { requireBranch, resolveBranch } from '../common/branch-scope';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  /** Employees only ever see active products. Owners can ask for everything. */
  async list(actor: AuthUser, includeInactive: boolean, branchId?: string) {
    const businessId = requireBusinessId(actor);
    const all = includeInactive && actor.role === Role.OWNER;
    const products = await this.prisma.product.findMany({
      where: { businessId, deletedAt: null, ...(all ? {} : { active: true }) },
      orderBy: { name: 'asc' },
    });
    // With a branch, each item carries that branch's own price when it has one
    const branch = await resolveBranch(this.prisma, actor, businessId, branchId);
    if (!branch) return products.map((p) => ({ ...p, defaultPrice: p.pricePerKg, branchPrice: false }));
    const own = await this.prisma.branchPrice.findMany({ where: { branchId: branch } });
    const byProduct = new Map(own.map((r) => [r.productId, r.pricePerKg]));
    return products.map((p) => ({ ...p, defaultPrice: p.pricePerKg, pricePerKg: byProduct.get(p.id) ?? p.pricePerKg, branchPrice: byProduct.has(p.id) }));
  }

  /** The price one branch charges for an item. The item's normal price stays for every other branch. */
  async setBranchPrice(actor: AuthUser, id: string, branchId: string, pricePerKg: number) {
    const businessId = requireBusinessId(actor);
    const branch = await requireBranch(this.prisma, actor, businessId, branchId);
    const product = await this.prisma.product.findFirst({ where: { id, businessId } });
    if (!product) throw new NotFoundException('Product not found');
    if (!product.priceSet) throw new BadRequestException('Set the normal price for this item first (choose All branches), then adjust it per branch.');
    await this.prisma.branchPrice.upsert({
      where: { branchId_productId: { branchId: branch, productId: id } },
      create: { branchId: branch, productId: id, pricePerKg },
      update: { pricePerKg },
    });
    // phones only download items that changed, so mark it changed
    await this.prisma.product.update({ where: { id }, data: { updatedAt: new Date() } });
    await audit(this.prisma, { businessId, userId: actor.id, action: 'product.branch_price', entity: 'product', entityId: id, meta: { branchId: branch, pricePerKg } });
    return { productId: id, branchId: branch, pricePerKg };
  }

  /** Back to the normal price for that branch. */
  async clearBranchPrice(actor: AuthUser, id: string, branchId: string) {
    const businessId = requireBusinessId(actor);
    const branch = await requireBranch(this.prisma, actor, businessId, branchId);
    await this.prisma.branchPrice.deleteMany({ where: { branchId: branch, productId: id, product: { businessId } } });
    await this.prisma.product.updateMany({ where: { id, businessId }, data: { updatedAt: new Date() } });
    return { ok: true };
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
    const existing = await this.prisma.product.findFirst({ where: { id, businessId, deletedAt: null } });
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

  /**
   * Removes an item from the items list and from stock. An item that was never sold is erased completely;
   * one with history is kept out of sight so old receipts and reports still add up.
   */
  async remove(actor: AuthUser, id: string) {
    const businessId = requireBusinessId(actor);
    const p = await this.prisma.product.findFirst({ where: { id, businessId, deletedAt: null } });
    if (!p) throw new NotFoundException('Product not found');
    const [sold, spent] = await Promise.all([
      this.prisma.saleItem.count({ where: { productId: id } }),
      this.prisma.expense.count({ where: { productId: id } }),
    ]);
    if (sold === 0 && spent === 0) {
      await this.prisma.$transaction([
        this.prisma.stockMovement.deleteMany({ where: { productId: id } }),
        this.prisma.branchPrice.deleteMany({ where: { productId: id } }),
        this.prisma.product.delete({ where: { id } }),
      ]);
    } else {
      // the name is freed so the same item can be added again later
      await this.prisma.product.update({
        where: { id },
        data: { deletedAt: new Date(), active: false, name: `${p.name} (deleted ${id.slice(0, 6)})` },
      });
    }
    await audit(this.prisma, { businessId, userId: actor.id, action: 'product.delete', entity: 'product', entityId: id, meta: { name: p.name } });
    return { ok: true };
  }
}
