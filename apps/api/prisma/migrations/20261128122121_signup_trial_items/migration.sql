-- CreateEnum
CREATE TYPE "ShopType" AS ENUM ('BUTCHERY', 'FISH', 'CEREALS', 'GROCERY', 'OTHER');

-- AlterTable
ALTER TABLE "businesses" ADD COLUMN     "paidUntil" TIMESTAMP(3),
ADD COLUMN     "shopType" "ShopType" NOT NULL DEFAULT 'BUTCHERY',
ADD COLUMN     "termsAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "trialEndsAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "priceSet" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "failedLogins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3);
