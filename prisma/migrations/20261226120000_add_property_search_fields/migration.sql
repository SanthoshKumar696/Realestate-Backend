BEGIN;

CREATE TYPE "PossessionStatus" AS ENUM ('READY_TO_MOVE', 'UNDER_CONSTRUCTION', 'IMMEDIATE');
CREATE TYPE "VerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED');
CREATE TYPE "OwnershipType" AS ENUM ('FREEHOLD', 'LEASEHOLD', 'CO_OPERATIVE', 'POWER_OF_ATTORNEY');

ALTER TABLE "Property"
  ADD COLUMN "slug" VARCHAR(220),
  ADD COLUMN "possessionStatus" "PossessionStatus" NOT NULL DEFAULT 'READY_TO_MOVE',
  ADD COLUMN "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  ADD COLUMN "ownershipType" "OwnershipType";

ALTER TABLE "LandDetails"
  ADD COLUMN "frontageMeters" DECIMAL(12,4),
  ADD COLUMN "zoningType" VARCHAR(100);

ALTER TABLE "CommercialDetails"
  ADD COLUMN "buildingType" VARCHAR(100);

UPDATE "Property"
SET "slug" =
  trim(BOTH '-' FROM regexp_replace(lower(COALESCE("title", 'property')), '[^[:alnum:]]+', '-', 'g'))
  || '-' || "id"
WHERE "slug" IS NULL;

CREATE UNIQUE INDEX "Property_slug_key" ON "Property"("slug");
CREATE INDEX "Property_purpose_listing_lifecycle_idx"
  ON "Property"("purpose", "lifecycle", "availability", "createdAt");
CREATE INDEX "PropertyLocation_city_locality_pincode_idx"
  ON "PropertyLocation"("city", "locality", "pincode");
CREATE INDEX "PropertyLocation_latitude_longitude_idx"
  ON "PropertyLocation"("latitude", "longitude");

COMMIT;
