import { ShopType } from '@prisma/client';

/**
 * Items a new shop starts with. They have no real price: they stay hidden from the till until the owner
 * sets one, so a shop can never sell at a made-up price by accident.
 */
export const STARTER_PRODUCTS: Record<ShopType, string[]> = {
  BUTCHERY: ['Beef', 'Goat meat', 'Mutton', 'Pork', 'Chicken', 'Liver', 'Offals', 'Beef with bones'],
  FISH: ['Tilapia', 'Nile perch', 'Omena', 'Catfish', 'Fillet', 'Mkorogo'],
  CEREALS: ['Maize', 'Beans', 'Rice', 'Green grams', 'Wheat flour', 'Maize flour', 'Sugar', 'Cooking fat'],
  GROCERY: ['Tomatoes', 'Onions', 'Potatoes', 'Cabbage', 'Bananas', 'Kales'],
  LAUNDRY: ['Wash and fold', 'Wash and iron', 'Ironing only', 'Duvets and blankets'],
  GAS: ['K-Gas 6kg refill', 'K-Gas 13kg refill', 'Total 6kg refill', 'Total 13kg refill', 'Pro Gas 6kg refill', 'Pro Gas 13kg refill'],
  OTHER: [],
};
