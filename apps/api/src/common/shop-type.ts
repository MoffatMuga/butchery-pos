import { ShopType } from '@prisma/client';

/** Laundry sells a service by the kilo, so there is no stock to count, restock or lose. Every other shop tracks stock. */
export const tracksStock = (shopType: ShopType): boolean => shopType !== ShopType.LAUNDRY;

/** Laundry is always sold by the weight on the scale, so the cashier never gets the "by amount" option. */
export const weighOnly = (shopType: ShopType): boolean => shopType === ShopType.LAUNDRY;

/** Gas is sold by the cylinder, not by weight: the quantity is a count and the price is per cylinder. */
export const sellByCount = (shopType: ShopType): boolean => shopType === ShopType.GAS;
