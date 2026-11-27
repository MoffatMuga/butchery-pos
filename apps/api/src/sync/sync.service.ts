import { HttpException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { SalesService } from '../sales/sales.service';
import { StockService } from '../stock/stock.service';
import { PullQueryDto, PushDto } from './sync.dto';

function reasonOf(e: unknown): string {
  if (e instanceof HttpException) {
    const res = e.getResponse();
    if (typeof res === 'string') return res;
    const msg = (res as { message?: string | string[] }).message;
    return Array.isArray(msg) ? msg.join(', ') : (msg ?? e.message);
  }
  return 'Unexpected error';
}

@Injectable()
export class SyncService {
  constructor(
    private prisma: PrismaService,
    private sales: SalesService,
    private stock: StockService,
  ) {}

  /**
   * Upload the phone's offline queue. Each sale is handled on its own, so one bad
   * sale never blocks the rest. The phone should mark `created` and `duplicates`
   * as synced, and keep (and show the cashier) anything in `rejected`.
   */
  async push(actor: AuthUser, dto: PushDto) {
    const businessId = requireBusinessId(actor);
    const created: string[] = [];
    const duplicates: string[] = [];
    const rejected: { id: string; reason: string }[] = [];

    for (const sale of dto.sales) {
      try {
        const result = await this.sales.ingest(actor, { ...sale, deviceId: sale.deviceId ?? dto.deviceId });
        (result.status === 'created' ? created : duplicates).push(sale.id);
      } catch (e) {
        rejected.push({ id: sale.id, reason: reasonOf(e) });
      }
    }

    if (dto.deviceId) {
      await this.prisma.device.updateMany({
        where: { id: dto.deviceId, businessId },
        data: { lastSyncAt: new Date() },
      });
    }

    return { created, duplicates, rejected, serverTime: new Date().toISOString() };
  }

  /**
   * What the phone needs to sell and to show roughly how much is left.
   * Pass `since` (the previous serverTime) to get only products that changed.
   */
  async pull(actor: AuthUser, q: PullQueryDto) {
    const businessId = requireBusinessId(actor);
    const serverTime = new Date().toISOString();

    const [business, products, stock] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { id: true, name: true } }),
      this.prisma.product.findMany({
        where: { businessId, ...(q.since ? { updatedAt: { gt: new Date(q.since) } } : {}) },
        orderBy: { name: 'asc' },
      }),
      this.stock.remaining(businessId, true),
    ]);

    return {
      serverTime,
      business,
      products: products.map((p) => ({ id: p.id, name: p.name, pricePerKg: p.pricePerKg, active: p.active })),
      stock: stock.map((s) => ({ productId: s.productId, remainingKg: s.remainingKg })),
    };
  }
}
