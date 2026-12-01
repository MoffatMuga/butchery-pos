import { ShopType } from '@prisma/client';

/** Laundry sells a service by the kilo, so there is no stock to count, restock or lose. Every other shop tracks stock. */
export const tracksStock = (shopType: ShopType): boolean => shopType !== ShopType.LAUNDRY;

/** Laundry and gas are always sold by the weight on the scale, so the cashier never gets the "by amount" option. */
export const weighOnly = (shopType: ShopType): boolean => shopType === ShopType.LAUNDRY || shopType === ShopType.GAS;
