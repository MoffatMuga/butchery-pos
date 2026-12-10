import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { tracksStock } from '../common/shop-type';
import { MovementType, PaymentMethod, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { isUniqueViolation } from '../common/audit';
import { priceSale } from './sale-calc';
import { SaleDto, SalesQueryDto } from './sales.dto';
import { inBranch, mainBranchId, resolveBranch } from '../common/branch-scope';

export type IngestResult = { status: 'created' | 'duplicate'; saleId: string };

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService) {}

  /**
   * Saves one sale uploaded by a phone. Safe to call again with the same sale:
   * the sale id (a UUID made on the phone) decides whether it was already saved.
   * Throws a normal HTTP exception when the sale itself is bad.
   */
  async ingest(actor: AuthUser, dto: SaleDto): Promise<IngestResult> {
    const businessId = requireBusinessId(actor);

    const existing = await this.prisma.sale.findUnique({ where: { id: dto.id }, select: { businessId: true } });
    if (existing) {
      if (existing.businessId !== businessId) throw new ConflictException('Sale id already used');
      return { status: 'duplicate', saleId: dto.id };
    }

    const createdAt = new Date(dto.createdAt);
    if (createdAt.getTime() > Date.now() + ONE_DAY_MS) {
      throw new BadRequestException("Sale time is in the future. Check the phone's clock.");
    }

    // Who made the sale
    const cashierId = dto.cashierId ?? actor.id;
    if (cashierId !== actor.id) {
      if (actor.role !== Role.OWNER) throw new ForbiddenException('You can only upload your own sales');
      const cashier = await this.prisma.user.findFirst({ where: { id: cashierId, businessId }, select: { id: true } });
      if (!cashier) throw new BadRequestException('Unknown cashier');
    }

    // Which phone (optional link; the sale is more important than the label)
    let deviceId: string | null = null;
    if (dto.deviceId) {
      const device = await this.prisma.device.findFirst({ where: { id: dto.deviceId, businessId }, select: { id: true } });
      deviceId = device?.id ?? null;
    }

    // Every product must belong to this business. Inactive ones are fine:
    // an offline phone may have sold something the owner switched off in the meantime.
    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, businessId },
      select: { id: true, name: true },
    });
    if (products.length !== productIds.length) throw new BadRequestException('Sale contains an unknown product');
    const byId = new Map(products.map((p) => [p.id, p]));

    // One name per line, in the same order as the lines
    const lineNames = dto.items.map((i) => byId.get(i.productId)!.name);

    const { lines, total } = priceSale(dto.items);
    const shop = await this.prisma.business.findUnique({ where: { id: businessId }, select: { shopType: true } });
    const trackStock = shop ? tracksStock(shop.shopType) : true;

    // Credit sales must say who owes the money, and that person must belong to this business
    let customerId: string | null = null;
    if (dto.paymentMethod === PaymentMethod.CREDIT) {
      if (!dto.customerId) throw new BadRequestException('A credit sale needs a customer');
      const customer = await this.prisma.customer.findFirst({
        where: { id: dto.customerId, businessId },
        select: { id: true },
      });
      if (!customer) throw new BadRequestException('Unknown customer. Sync the customer first.');
      customerId = customer.id;
    }

    // An M-Pesa sale that claims to come from an STK push must match a real, successful, unused payment
    let mpesaPaymentId: string | null = null;
    let paymentRef = dto.paymentRef;
    if (dto.mpesaPaymentId) {
      const pay = await this.prisma.mpesaPayment.findFirst({
        where: { id: dto.mpesaPaymentId, businessId },
        include: { sale: { select: { id: true } } },
      });
      if (!pay || pay.status !== 'SUCCESS') throw new BadRequestException('The M-Pesa payment was not confirmed');
      if (pay.sale && pay.sale.id !== dto.id) throw new BadRequestException('That M-Pesa payment was already used for another sale');
      // STK pushes are whole shillings, so the sale total may differ by less than one shilling
      if (pay.amount.sub(total).abs().gte(1)) throw new BadRequestException('The M-Pesa amount does not match the sale total');
      mpesaPaymentId = pay.id;
      paymentRef = paymentRef || pay.receipt || undefined;
    }

    // The branch: the cashier's own. An owner selling from their phone says which branch they are working in.
    let branchId = (await this.prisma.user.findUnique({ where: { id: cashierId }, select: { branchId: true } }))?.branchId ?? null;
    if (dto.branchId && actor.role === Role.OWNER) {
      const ok = await this.prisma.branch.findFirst({ where: { id: dto.branchId, businessId }, select: { id: true } });
      if (!ok) throw new BadRequestException('Unknown branch');
      branchId = ok.id;
    }
    if (!branchId) branchId = await mainBranchId(this.prisma, businessId);

    // Cash taken at the counter: keep what was handed over and the change, so the drawer can be counted.
    // Only kept when it covers the total. A figure that does not is ignored; it never rejects a sale that already happened.
    let cashGiven: Prisma.Decimal | null = null;
    let changeGiven: Prisma.Decimal | null = null;
    if (dto.paymentMethod === PaymentMethod.CASH && dto.cashGiven !== undefined) {
      const given = new Prisma.Decimal(dto.cashGiven);
      if (given.gte(total)) {
        cashGiven = given;
        changeGiven = given.sub(total);
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.sale.create({
          data: {
            id: dto.id,
            businessId,
            cashierId,
            branchId,
            deviceId,
            receiptNo: dto.receiptNo,
            total,
            cashGiven,
            changeGiven,
            paymentMethod: dto.paymentMethod,
            paymentRef,
            customerId,
            mpesaPaymentId,
            createdAt,
            items: {
              create: lines.map((l, i) => ({
                productId: l.productId,
                productName: lineNames[i],
                weightKg: l.weightKg,
                pricePerKg: l.pricePerKg,
                amount: l.amount,
              })),
            },
          },
        });
        // Stock goes down by the weight sold. Dated when the sale happened, not when it synced,
        // so the day's numbers are right even if a phone uploads a day late.
        if (trackStock) await tx.stockMovement.createMany({
          data: lines.map((l) => ({
            businessId,
            branchId,
            productId: l.productId,
            type: MovementType.SALE,
            kg: l.weightKg.neg(),
            saleId: dto.id,
            createdById: cashierId,
            createdAt,
          })),
        });
      });
      return { status: 'created', saleId: dto.id };
    } catch (e) {
      if (isUniqueViolation(e)) {
        // Two uploads of the same sale at the same moment, or a clashing receipt number
        const nowExists = await this.prisma.sale.findUnique({ where: { id: dto.id }, select: { id: true } });
        if (nowExists) return { status: 'duplicate', saleId: dto.id };
        throw new ConflictException(`Receipt number ${dto.receiptNo} is already used by another sale`);
      }
      throw e;
    }
  }

  async list(actor: AuthUser, q: SalesQueryDto) {
    const businessId = requireBusinessId(actor);
    const branchId = await resolveBranch(this.prisma, actor, businessId, q.branchId);
    const mainId = branchId && actor.role === Role.OWNER ? await mainBranchId(this.prisma, businessId) : null;
    // Cashiers only ever see their own sales
    const cashierId = actor.role === Role.EMPLOYEE ? actor.id : q.cashierId;
    return this.prisma.sale.findMany({
      where: {
        businessId,
        cashierId,
        ...(actor.role === Role.OWNER ? inBranch(branchId, mainId) : {}),
        createdAt: {
          gte: q.from ? new Date(q.from) : undefined,
          lte: q.to ? new Date(q.to) : undefined,
        },
      },
      include: {
        items: true,
        cashier: { select: { name: true } },
        device: { select: { code: true } },
        customer: { select: { id: true, name: true } },
        branch: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: q.limit ?? 100,
    });
  }

  /** Everything needed to (re)print a receipt. */
  async get(actor: AuthUser, id: string) {
    const businessId = requireBusinessId(actor);
    const sale = await this.prisma.sale.findFirst({
      where: { id, businessId, ...(actor.role === Role.EMPLOYEE ? { cashierId: actor.id } : {}) },
      include: {
        items: true,
        cashier: { select: { name: true } },
        device: { select: { code: true } },
        business: { select: { name: true } },
      },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    return sale;
  }
}
