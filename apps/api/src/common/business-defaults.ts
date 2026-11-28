import { Prisma, PrismaClient, ShopType } from '@prisma/client';
import { STARTER_PRODUCTS } from './starter-products';

type Db = Prisma.TransactionClient | PrismaClient;

/**
 * Gives a brand-new shop its starter items (hidden until the owner sets a price). Safe to run again:
 * it never changes anything that already exists. The cashier can only sell what the owner has listed.
 */
export async function ensureBusinessDefaults(db: Db, businessId: string, shopType?: ShopType) {
  if (!shopType) return;
  await db.product.createMany({
    data: STARTER_PRODUCTS[shopType].map((name) => ({ businessId, name, pricePerKg: 1, active: false, priceSet: false })),
    skipDuplicates: true,
  });
}
