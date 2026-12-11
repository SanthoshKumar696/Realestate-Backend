-- CreateEnum
CREATE TYPE "RentPeriod" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY');

-- AlterTable
ALTER TABLE "ApartmentDetails" ADD COLUMN     "facing" VARCHAR(30);

-- AlterTable
ALTER TABLE "PropertyPricing" ADD COLUMN     "deposit" DECIMAL(16,2),
ADD COLUMN     "rentPeriod" "RentPeriod";
