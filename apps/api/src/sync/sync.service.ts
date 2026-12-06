import { sellByCount, tracksStock, weighOnly } from '../common/shop-type';
import { HttpException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, requireBusinessId } from '../auth/auth.types';
import { SalesService } from '../sales/sales.service';
import { StockService } from '../stock/stock.service';
import { CustomersService } from '../customers/customers.service';
import { ensureBusinessDefaults } from '../common/business-defaults';
import { subscriptionOf } from '../common/subscription';
import { ExpensesService } from '../expenses/expenses.service';
import { ClosesService } from '../closes/closes.service';
import { MpesaService } from '../mpesa/mpesa.service';
import { PesapalService } from '../pesapal/pesapal.service';
import { PullQueryDto, PushDto } from './sync.dto';
import { mainBranchId, resolveBranch } from '../common/branch-scope';
import { Role } from '@prisma/client';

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
    private customers: CustomersService,
    private mpesa: MpesaService,
    private pesapal: PesapalService,
    private expenses: ExpensesService,
    private closes: ClosesService,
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

    // Customers and their payments first: a credit sale in this same batch may point at a new customer
    const customersDone: { accepted: string[]; rejected: { id: string; reason: string }[] } = { accepted: [], rejected: [] };
    for (const c of dto.customers ?? []) {
      try {
        await this.customers.create(actor, c);
        customersDone.accepted.push(c.id);
      } catch (e) {
        customersDone.rejected.push({ id: c.id, reason: reasonOf(e) });
      }
    }
    const paymentsDone: { accepted: string[]; rejected: { id: string; reason: string }[] } = { accepted: [], rejected: [] };
    for (const p of dto.payments ?? []) {
      try {
        await this.customers.addPayment(actor, p);
        paymentsDone.accepted.push(p.id);
      } catch (e) {
        paymentsDone.rejected.push({ id: p.id, reason: reasonOf(e) });
      }
    }

    const expensesDone: { accepted: string[]; rejected: { id: string; reason: string }[] } = { accepted: [], rejected: [] };
    for (const x of dto.expenses ?? []) {
      try {
        await this.expenses.create(actor, x);
        expensesDone.accepted.push(x.id);
      } catch (e) {
        expensesDone.rejected.push({ id: x.id, reason: reasonOf(e) });
      }
    }

    for (const sale of dto.sales) {
      try {
        const result = await this.sales.ingest(actor, { ...sale, deviceId: sale.deviceId ?? dto.deviceId });
        (result.status === 'created' ? created : duplicates).push(sale.id);
      } catch (e) {
        rejected.push({ id: sale.id, reason: reasonOf(e) });
      }
    }

    // Day closes go last: the server adds up that day's sales, payments and expenses, which must be uploaded first
    const closesDone: { accepted: string[]; rejected: { id: string; reason: string }[] } = { accepted: [], rejected: [] };
    for (const c of dto.closes ?? []) {
      try {
        await this.closes.create(actor, c);
        closesDone.accepted.push(c.id);
      } catch (e) {
        closesDone.rejected.push({ id: c.id, reason: reasonOf(e) });
      }
    }

    if (dto.deviceId) {
      await this.prisma.device.updateMany({
        where: { id: dto.deviceId, businessId },
        data: { lastSyncAt: new Date() },
      });
    }

    return { created, duplicates, rejected, customers: customersDone, payments: paymentsDone, expenses: expensesDone, closes: closesDone, serverTime: new Date().toISOString() };
  }

  /**
   * What the phone needs to sell and to show roughly how much is left.
   * Pass `since` (the previous serverTime) to get only products that changed.
   */
  async pull(actor: AuthUser, q: PullQueryDto) {
    const businessId = requireBusinessId(actor);
    const serverTime = new Date().toISOString();

    // Shops made before the starter items existed get them the first time their phone syncs
    await ensureBusinessDefaults(this.prisma, businessId);

    // Which branch this phone is working in: the cashier's own, or the one the owner picked (else their own)
    let branchId = await resolveBranch(this.prisma, actor, businessId, q.branchId);
    if (!branchId) {
      const me = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { branchId: true } });
      branchId = me?.branchId ?? (await mainBranchId(this.prisma, businessId));
    }
    const [branch, branches, prices] = await Promise.all([
      this.prisma.branch.findUniqueOrThrow({ where: { id: branchId }, select: { id: true, name: true } }),
      actor.role === Role.OWNER ? this.prisma.branch.findMany({ where: { businessId, active: true }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true } }) : Promise.resolve([]),
      this.prisma.branchPrice.findMany({ where: { branchId } }),
    ]);
    const ownPrice = new Map(prices.map((r) => [r.productId, r.pricePerKg]));

    const [business, products, stock, customers, mpesaEnabled, pesapalEnabled] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { id: true, name: true, phone: true, address: true, receiptFooter: true, shopType: true, trialEndsAt: true, paidUntil: true } }),
      this.prisma.product.findMany({
        where: { businessId, ...(q.since ? { updatedAt: { gt: new Date(q.since) } } : {}) },
        orderBy: { name: 'asc' },
      }),
      this.stock.remaining(businessId, true, branchId),
      this.customers.list(actor),
      this.mpesa.isEnabled(businessId),
      this.pesapal.isEnabled(businessId),
    ]);

    return {
      serverTime,
      business: {
        id: business.id,
        name: business.name,
        phone: business.phone,
        address: business.address,
        receiptFooter: business.receiptFooter,
        shopType: business.shopType,
        tracksStock: tracksStock(business.shopType),
        weighOnly: weighOnly(business.shopType),
        sellByCount: sellByCount(business.shopType),
      },
      subscription: subscriptionOf(business),
      branch,
      branches,
      products: products.map((p) => ({ id: p.id, name: p.name, pricePerKg: ownPrice.get(p.id) ?? p.pricePerKg, active: p.active })),
      stock: stock.map((s) => ({ productId: s.productId, remainingKg: s.remainingKg })),
      // everyone the shop sells to on credit, and what each owes as of this moment
      customers: customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone, owed: c.owed })),
      mpesa: { enabled: mpesaEnabled },
      pesapal: { enabled: pesapalEnabled },
    };
  }
}
