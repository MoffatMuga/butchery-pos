import { ShopType } from '@prisma/client';

/** Laundry sells a service by the kilo, so there is no stock to count, restock or lose. Every other shop tracks stock. */
export const tracksStock = (shopType: ShopType): boolean => shopType !== ShopType.LAUNDRY;
