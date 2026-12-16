BEGIN;

-- Preserve the existing schema while all UUID-to-integer mappings are built.
ALTER TABLE "UserProfile" DROP CONSTRAINT IF EXISTS "UserProfile_userId_fkey";
ALTER TABLE "RefreshToken" DROP CONSTRAINT IF EXISTS "RefreshToken_userId_fkey";
ALTER TABLE "PasswordResetToken" DROP CONSTRAINT IF EXISTS "PasswordResetToken_userId_fkey";
ALTER TABLE "PropertyType" DROP CONSTRAINT IF EXISTS "PropertyType_categoryId_fkey";
ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS "Property_ownerId_fkey";
ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS "Property_categoryId_fkey";
ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS "Property_typeId_fkey";
ALTER TABLE "PropertyPricing" DROP CONSTRAINT IF EXISTS "PropertyPricing_propertyId_fkey";
ALTER TABLE "PropertyLocation" DROP CONSTRAINT IF EXISTS "PropertyLocation_propertyId_fkey";
ALTER TABLE "PropertyListing" DROP CONSTRAINT IF EXISTS "PropertyListing_propertyId_fkey";
ALTER TABLE "ListingStatusHistory" DROP CONSTRAINT IF EXISTS "ListingStatusHistory_listingId_fkey";
ALTER TABLE "ApartmentDetails" DROP CONSTRAINT IF EXISTS "ApartmentDetails_propertyId_fkey";
ALTER TABLE "HouseDetails" DROP CONSTRAINT IF EXISTS "HouseDetails_propertyId_fkey";
ALTER TABLE "LandDetails" DROP CONSTRAINT IF EXISTS "LandDetails_propertyId_fkey";
ALTER TABLE "AgriculturalDetails" DROP CONSTRAINT IF EXISTS "AgriculturalDetails_propertyId_fkey";
ALTER TABLE "CommercialDetails" DROP CONSTRAINT IF EXISTS "CommercialDetails_propertyId_fkey";
ALTER TABLE "IndustrialDetails" DROP CONSTRAINT IF EXISTS "IndustrialDetails_propertyId_fkey";
ALTER TABLE "PropertyAmenity" DROP CONSTRAINT IF EXISTS "PropertyAmenity_propertyId_fkey";
ALTER TABLE "PropertyAmenity" DROP CONSTRAINT IF EXISTS "PropertyAmenity_amenityId_fkey";
ALTER TABLE "PropertyMedia" DROP CONSTRAINT IF EXISTS "PropertyMedia_propertyId_fkey";
ALTER TABLE "PropertyDocument" DROP CONSTRAINT IF EXISTS "PropertyDocument_propertyId_fkey";
ALTER TABLE "PropertyReport" DROP CONSTRAINT IF EXISTS "PropertyReport_propertyId_fkey";

DROP INDEX IF EXISTS "User_accountStatus_idx";
DROP INDEX IF EXISTS "RefreshToken_tokenHash_key";
DROP INDEX IF EXISTS "RefreshToken_userId_expiresAt_idx";
DROP INDEX IF EXISTS "PasswordResetToken_tokenHash_key";
DROP INDEX IF EXISTS "PasswordResetToken_userId_expiresAt_idx";
DROP INDEX IF EXISTS "PropertyCategory_slug_key";
DROP INDEX IF EXISTS "PropertyType_categoryId_idx";
DROP INDEX IF EXISTS "PropertyType_categoryId_slug_key";
DROP INDEX IF EXISTS "Property_ownerId_lifecycle_createdAt_idx";
DROP INDEX IF EXISTS "Property_categoryId_typeId_idx";
DROP INDEX IF EXISTS "Property_purpose_areaSquareMeters_idx";
DROP INDEX IF EXISTS "PropertyPricing_amount_idx";
DROP INDEX IF EXISTS "PropertyLocation_state_district_city_idx";
DROP INDEX IF EXISTS "PropertyLocation_pincode_idx";
DROP INDEX IF EXISTS "PropertyListing_propertyId_key";
DROP INDEX IF EXISTS "PropertyListing_status_publishedAt_idx";
DROP INDEX IF EXISTS "ListingStatusHistory_listingId_createdAt_idx";
DROP INDEX IF EXISTS "Amenity_slug_key";
DROP INDEX IF EXISTS "Amenity_isActive_name_idx";
DROP INDEX IF EXISTS "PropertyAmenity_amenityId_propertyId_idx";
DROP INDEX IF EXISTS "PropertyMedia_storageKey_key";
DROP INDEX IF EXISTS "PropertyMedia_propertyId_sortOrder_idx";
DROP INDEX IF EXISTS "PropertyDocument_storageKey_key";
DROP INDEX IF EXISTS "PropertyDocument_propertyId_createdAt_idx";
DROP INDEX IF EXISTS "PropertyReport_propertyId_status_createdAt_idx";

-- Add integer primary-key candidates. Row_number supplies one stable new ID per old UUID row.
ALTER TABLE "User" ADD COLUMN "_new_id" INTEGER;
UPDATE "User" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "User") m
WHERE t."id" = m."id";
ALTER TABLE "User" ALTER COLUMN "_new_id" SET NOT NULL;

ALTER TABLE "PropertyCategory" ADD COLUMN "_new_id" INTEGER;
UPDATE "PropertyCategory" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyCategory") m
WHERE t."id" = m."id";
ALTER TABLE "PropertyCategory" ALTER COLUMN "_new_id" SET NOT NULL;

ALTER TABLE "PropertyType" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_categoryId" INTEGER;
UPDATE "PropertyType" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyType") m
WHERE t."id" = m."id";
UPDATE "PropertyType" t SET "_new_categoryId" = c."_new_id"
FROM "PropertyCategory" c WHERE t."categoryId" = c."id";
ALTER TABLE "PropertyType" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PropertyType" ALTER COLUMN "_new_categoryId" SET NOT NULL;

ALTER TABLE "Amenity" ADD COLUMN "_new_id" INTEGER;
UPDATE "Amenity" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "Amenity") m
WHERE t."id" = m."id";
ALTER TABLE "Amenity" ALTER COLUMN "_new_id" SET NOT NULL;

ALTER TABLE "Property" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_ownerId" INTEGER, ADD COLUMN "_new_categoryId" INTEGER, ADD COLUMN "_new_typeId" INTEGER;
UPDATE "Property" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "Property") m
WHERE t."id" = m."id";
UPDATE "Property" t SET "_new_ownerId" = u."_new_id"
FROM "User" u WHERE t."ownerId" = u."id";
UPDATE "Property" t SET "_new_categoryId" = c."_new_id"
FROM "PropertyCategory" c WHERE t."categoryId" = c."id";
UPDATE "Property" t SET "_new_typeId" = p."_new_id"
FROM "PropertyType" p WHERE t."typeId" = p."id";
ALTER TABLE "Property" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "Property" ALTER COLUMN "_new_ownerId" SET NOT NULL;
ALTER TABLE "Property" ALTER COLUMN "_new_categoryId" SET NOT NULL;
ALTER TABLE "Property" ALTER COLUMN "_new_typeId" SET NOT NULL;

ALTER TABLE "RefreshToken" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_userId" INTEGER;
UPDATE "RefreshToken" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "RefreshToken") m
WHERE t."id" = m."id";
UPDATE "RefreshToken" t SET "_new_userId" = u."_new_id"
FROM "User" u WHERE t."userId" = u."id";
ALTER TABLE "RefreshToken" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "RefreshToken" ALTER COLUMN "_new_userId" SET NOT NULL;

ALTER TABLE "PasswordResetToken" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_userId" INTEGER;
UPDATE "PasswordResetToken" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PasswordResetToken") m
WHERE t."id" = m."id";
UPDATE "PasswordResetToken" t SET "_new_userId" = u."_new_id"
FROM "User" u WHERE t."userId" = u."id";
ALTER TABLE "PasswordResetToken" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PasswordResetToken" ALTER COLUMN "_new_userId" SET NOT NULL;

ALTER TABLE "UserProfile" ADD COLUMN "_new_userId" INTEGER;
UPDATE "UserProfile" t SET "_new_userId" = u."_new_id"
FROM "User" u WHERE t."userId" = u."id";
ALTER TABLE "UserProfile" ALTER COLUMN "_new_userId" SET NOT NULL;

ALTER TABLE "PropertyListing" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyListing" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyListing") m
WHERE t."id" = m."id";
UPDATE "PropertyListing" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyListing" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PropertyListing" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "ListingStatusHistory" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_listingId" INTEGER;
UPDATE "ListingStatusHistory" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "ListingStatusHistory") m
WHERE t."id" = m."id";
UPDATE "ListingStatusHistory" t SET "_new_listingId" = l."_new_id"
FROM "PropertyListing" l WHERE t."listingId" = l."id";
ALTER TABLE "ListingStatusHistory" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "ListingStatusHistory" ALTER COLUMN "_new_listingId" SET NOT NULL;

ALTER TABLE "PropertyMedia" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyMedia" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyMedia") m
WHERE t."id" = m."id";
UPDATE "PropertyMedia" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyMedia" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PropertyMedia" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "PropertyDocument" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyDocument" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyDocument") m
WHERE t."id" = m."id";
UPDATE "PropertyDocument" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyDocument" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PropertyDocument" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "PropertyReport" ADD COLUMN "_new_id" INTEGER, ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyReport" t SET "_new_id" = m."rn"
FROM (SELECT "id", row_number() OVER (ORDER BY "id")::INTEGER AS "rn" FROM "PropertyReport") m
WHERE t."id" = m."id";
UPDATE "PropertyReport" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyReport" ALTER COLUMN "_new_id" SET NOT NULL;
ALTER TABLE "PropertyReport" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "PropertyPricing" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyPricing" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyPricing" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "PropertyLocation" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "PropertyLocation" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "PropertyLocation" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "ApartmentDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "ApartmentDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "ApartmentDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "HouseDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "HouseDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "HouseDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "LandDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "LandDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "LandDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "AgriculturalDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "AgriculturalDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "AgriculturalDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "CommercialDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "CommercialDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "CommercialDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "IndustrialDetails" ADD COLUMN "_new_propertyId" INTEGER;
UPDATE "IndustrialDetails" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
ALTER TABLE "IndustrialDetails" ALTER COLUMN "_new_propertyId" SET NOT NULL;

ALTER TABLE "PropertyAmenity" ADD COLUMN "_new_propertyId" INTEGER, ADD COLUMN "_new_amenityId" INTEGER;
UPDATE "PropertyAmenity" t SET "_new_propertyId" = p."_new_id"
FROM "Property" p WHERE t."propertyId" = p."id";
UPDATE "PropertyAmenity" t SET "_new_amenityId" = a."_new_id"
FROM "Amenity" a WHERE t."amenityId" = a."id";
ALTER TABLE "PropertyAmenity" ALTER COLUMN "_new_propertyId" SET NOT NULL;
ALTER TABLE "PropertyAmenity" ALTER COLUMN "_new_amenityId" SET NOT NULL;

-- Drop old primary keys and UUID columns only after every relationship is mapped.
ALTER TABLE "User" DROP CONSTRAINT "User_pkey";
ALTER TABLE "UserProfile" DROP CONSTRAINT "UserProfile_pkey";
ALTER TABLE "RefreshToken" DROP CONSTRAINT "RefreshToken_pkey";
ALTER TABLE "PasswordResetToken" DROP CONSTRAINT "PasswordResetToken_pkey";
ALTER TABLE "PropertyCategory" DROP CONSTRAINT "PropertyCategory_pkey";
ALTER TABLE "PropertyType" DROP CONSTRAINT "PropertyType_pkey";
ALTER TABLE "Property" DROP CONSTRAINT "Property_pkey";
ALTER TABLE "PropertyPricing" DROP CONSTRAINT "PropertyPricing_pkey";
ALTER TABLE "PropertyLocation" DROP CONSTRAINT "PropertyLocation_pkey";
ALTER TABLE "PropertyListing" DROP CONSTRAINT "PropertyListing_pkey";
ALTER TABLE "ListingStatusHistory" DROP CONSTRAINT "ListingStatusHistory_pkey";
ALTER TABLE "ApartmentDetails" DROP CONSTRAINT "ApartmentDetails_pkey";
ALTER TABLE "HouseDetails" DROP CONSTRAINT "HouseDetails_pkey";
ALTER TABLE "LandDetails" DROP CONSTRAINT "LandDetails_pkey";
ALTER TABLE "AgriculturalDetails" DROP CONSTRAINT "AgriculturalDetails_pkey";
ALTER TABLE "CommercialDetails" DROP CONSTRAINT "CommercialDetails_pkey";
ALTER TABLE "IndustrialDetails" DROP CONSTRAINT "IndustrialDetails_pkey";
ALTER TABLE "Amenity" DROP CONSTRAINT "Amenity_pkey";
ALTER TABLE "PropertyAmenity" DROP CONSTRAINT "PropertyAmenity_pkey";
ALTER TABLE "PropertyMedia" DROP CONSTRAINT "PropertyMedia_pkey";
ALTER TABLE "PropertyDocument" DROP CONSTRAINT "PropertyDocument_pkey";
ALTER TABLE "PropertyReport" DROP CONSTRAINT "PropertyReport_pkey";

ALTER TABLE "User" DROP COLUMN "id";
ALTER TABLE "UserProfile" DROP COLUMN "userId";
ALTER TABLE "RefreshToken" DROP COLUMN "id", DROP COLUMN "userId";
ALTER TABLE "PasswordResetToken" DROP COLUMN "id", DROP COLUMN "userId";
ALTER TABLE "PropertyCategory" DROP COLUMN "id";
ALTER TABLE "PropertyType" DROP COLUMN "id", DROP COLUMN "categoryId";
ALTER TABLE "Property" DROP COLUMN "id", DROP COLUMN "ownerId", DROP COLUMN "categoryId", DROP COLUMN "typeId";
ALTER TABLE "PropertyPricing" DROP COLUMN "propertyId";
ALTER TABLE "PropertyLocation" DROP COLUMN "propertyId";
ALTER TABLE "PropertyListing" DROP COLUMN "id", DROP COLUMN "propertyId";
ALTER TABLE "ListingStatusHistory" DROP COLUMN "id", DROP COLUMN "listingId";
ALTER TABLE "ApartmentDetails" DROP COLUMN "propertyId";
ALTER TABLE "HouseDetails" DROP COLUMN "propertyId";
ALTER TABLE "LandDetails" DROP COLUMN "propertyId";
ALTER TABLE "AgriculturalDetails" DROP COLUMN "propertyId";
ALTER TABLE "CommercialDetails" DROP COLUMN "propertyId";
ALTER TABLE "IndustrialDetails" DROP COLUMN "propertyId";
ALTER TABLE "Amenity" DROP COLUMN "id";
ALTER TABLE "PropertyAmenity" DROP COLUMN "propertyId", DROP COLUMN "amenityId";
ALTER TABLE "PropertyMedia" DROP COLUMN "id", DROP COLUMN "propertyId";
ALTER TABLE "PropertyDocument" DROP COLUMN "id", DROP COLUMN "propertyId";
ALTER TABLE "PropertyReport" DROP COLUMN "id", DROP COLUMN "propertyId";

ALTER TABLE "User" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "UserProfile" RENAME COLUMN "_new_userId" TO "userId";
ALTER TABLE "RefreshToken" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "RefreshToken" RENAME COLUMN "_new_userId" TO "userId";
ALTER TABLE "PasswordResetToken" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PasswordResetToken" RENAME COLUMN "_new_userId" TO "userId";
ALTER TABLE "PropertyCategory" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyType" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyType" RENAME COLUMN "_new_categoryId" TO "categoryId";
ALTER TABLE "Property" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "Property" RENAME COLUMN "_new_ownerId" TO "ownerId";
ALTER TABLE "Property" RENAME COLUMN "_new_categoryId" TO "categoryId";
ALTER TABLE "Property" RENAME COLUMN "_new_typeId" TO "typeId";
ALTER TABLE "PropertyPricing" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "PropertyLocation" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "PropertyListing" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyListing" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "ListingStatusHistory" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "ListingStatusHistory" RENAME COLUMN "_new_listingId" TO "listingId";
ALTER TABLE "ApartmentDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "HouseDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "LandDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "AgriculturalDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "CommercialDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "IndustrialDetails" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "Amenity" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyAmenity" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "PropertyAmenity" RENAME COLUMN "_new_amenityId" TO "amenityId";
ALTER TABLE "PropertyMedia" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyMedia" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "PropertyDocument" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyDocument" RENAME COLUMN "_new_propertyId" TO "propertyId";
ALTER TABLE "PropertyReport" RENAME COLUMN "_new_id" TO "id";
ALTER TABLE "PropertyReport" RENAME COLUMN "_new_propertyId" TO "propertyId";

-- Restore primary keys and integer sequences.
ALTER TABLE "User" ADD CONSTRAINT "User_pkey" PRIMARY KEY ("id");
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("userId");
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id");
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyCategory" ADD CONSTRAINT "PropertyCategory_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyType" ADD CONSTRAINT "PropertyType_pkey" PRIMARY KEY ("id");
ALTER TABLE "Property" ADD CONSTRAINT "Property_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyPricing" ADD CONSTRAINT "PropertyPricing_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "PropertyLocation" ADD CONSTRAINT "PropertyLocation_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_pkey" PRIMARY KEY ("id");
ALTER TABLE "ListingStatusHistory" ADD CONSTRAINT "ListingStatusHistory_pkey" PRIMARY KEY ("id");
ALTER TABLE "ApartmentDetails" ADD CONSTRAINT "ApartmentDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "HouseDetails" ADD CONSTRAINT "HouseDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "LandDetails" ADD CONSTRAINT "LandDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "AgriculturalDetails" ADD CONSTRAINT "AgriculturalDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "CommercialDetails" ADD CONSTRAINT "CommercialDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "IndustrialDetails" ADD CONSTRAINT "IndustrialDetails_pkey" PRIMARY KEY ("propertyId");
ALTER TABLE "Amenity" ADD CONSTRAINT "Amenity_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyAmenity" ADD CONSTRAINT "PropertyAmenity_pkey" PRIMARY KEY ("propertyId", "amenityId");
ALTER TABLE "PropertyMedia" ADD CONSTRAINT "PropertyMedia_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyDocument" ADD CONSTRAINT "PropertyDocument_pkey" PRIMARY KEY ("id");
ALTER TABLE "PropertyReport" ADD CONSTRAINT "PropertyReport_pkey" PRIMARY KEY ("id");

CREATE SEQUENCE "User_id_seq" AS INTEGER START 1 OWNED BY "User"."id";
CREATE SEQUENCE "RefreshToken_id_seq" AS INTEGER START 1 OWNED BY "RefreshToken"."id";
CREATE SEQUENCE "PasswordResetToken_id_seq" AS INTEGER START 1 OWNED BY "PasswordResetToken"."id";
CREATE SEQUENCE "PropertyCategory_id_seq" AS INTEGER START 1 OWNED BY "PropertyCategory"."id";
CREATE SEQUENCE "PropertyType_id_seq" AS INTEGER START 1 OWNED BY "PropertyType"."id";
CREATE SEQUENCE "Property_id_seq" AS INTEGER START 1 OWNED BY "Property"."id";
CREATE SEQUENCE "PropertyListing_id_seq" AS INTEGER START 1 OWNED BY "PropertyListing"."id";
CREATE SEQUENCE "ListingStatusHistory_id_seq" AS INTEGER START 1 OWNED BY "ListingStatusHistory"."id";
CREATE SEQUENCE "Amenity_id_seq" AS INTEGER START 1 OWNED BY "Amenity"."id";
CREATE SEQUENCE "PropertyMedia_id_seq" AS INTEGER START 1 OWNED BY "PropertyMedia"."id";
CREATE SEQUENCE "PropertyDocument_id_seq" AS INTEGER START 1 OWNED BY "PropertyDocument"."id";
CREATE SEQUENCE "PropertyReport_id_seq" AS INTEGER START 1 OWNED BY "PropertyReport"."id";

ALTER TABLE "User" ALTER COLUMN "id" SET DEFAULT nextval('"User_id_seq"');
ALTER TABLE "RefreshToken" ALTER COLUMN "id" SET DEFAULT nextval('"RefreshToken_id_seq"');
ALTER TABLE "PasswordResetToken" ALTER COLUMN "id" SET DEFAULT nextval('"PasswordResetToken_id_seq"');
ALTER TABLE "PropertyCategory" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyCategory_id_seq"');
ALTER TABLE "PropertyType" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyType_id_seq"');
ALTER TABLE "Property" ALTER COLUMN "id" SET DEFAULT nextval('"Property_id_seq"');
ALTER TABLE "PropertyListing" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyListing_id_seq"');
ALTER TABLE "ListingStatusHistory" ALTER COLUMN "id" SET DEFAULT nextval('"ListingStatusHistory_id_seq"');
ALTER TABLE "Amenity" ALTER COLUMN "id" SET DEFAULT nextval('"Amenity_id_seq"');
ALTER TABLE "PropertyMedia" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyMedia_id_seq"');
ALTER TABLE "PropertyDocument" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyDocument_id_seq"');
ALTER TABLE "PropertyReport" ALTER COLUMN "id" SET DEFAULT nextval('"PropertyReport_id_seq"');

SELECT setval('"User_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "User"), 0), 1), EXISTS (SELECT 1 FROM "User"));
SELECT setval('"RefreshToken_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "RefreshToken"), 0), 1), EXISTS (SELECT 1 FROM "RefreshToken"));
SELECT setval('"PasswordResetToken_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PasswordResetToken"), 0), 1), EXISTS (SELECT 1 FROM "PasswordResetToken"));
SELECT setval('"PropertyCategory_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyCategory"), 0), 1), EXISTS (SELECT 1 FROM "PropertyCategory"));
SELECT setval('"PropertyType_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyType"), 0), 1), EXISTS (SELECT 1 FROM "PropertyType"));
SELECT setval('"Property_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "Property"), 0), 1), EXISTS (SELECT 1 FROM "Property"));
SELECT setval('"PropertyListing_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyListing"), 0), 1), EXISTS (SELECT 1 FROM "PropertyListing"));
SELECT setval('"ListingStatusHistory_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "ListingStatusHistory"), 0), 1), EXISTS (SELECT 1 FROM "ListingStatusHistory"));
SELECT setval('"Amenity_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "Amenity"), 0), 1), EXISTS (SELECT 1 FROM "Amenity"));
SELECT setval('"PropertyMedia_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyMedia"), 0), 1), EXISTS (SELECT 1 FROM "PropertyMedia"));
SELECT setval('"PropertyDocument_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyDocument"), 0), 1), EXISTS (SELECT 1 FROM "PropertyDocument"));
SELECT setval('"PropertyReport_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "PropertyReport"), 0), 1), EXISTS (SELECT 1 FROM "PropertyReport"));

-- Restore foreign keys and indexes.
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyType" ADD CONSTRAINT "PropertyType_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PropertyCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Property" ADD CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Property" ADD CONSTRAINT "Property_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PropertyCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Property" ADD CONSTRAINT "Property_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "PropertyType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PropertyPricing" ADD CONSTRAINT "PropertyPricing_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyLocation" ADD CONSTRAINT "PropertyLocation_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ListingStatusHistory" ADD CONSTRAINT "ListingStatusHistory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "PropertyListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApartmentDetails" ADD CONSTRAINT "ApartmentDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HouseDetails" ADD CONSTRAINT "HouseDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LandDetails" ADD CONSTRAINT "LandDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgriculturalDetails" ADD CONSTRAINT "AgriculturalDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommercialDetails" ADD CONSTRAINT "CommercialDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IndustrialDetails" ADD CONSTRAINT "IndustrialDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyAmenity" ADD CONSTRAINT "PropertyAmenity_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyAmenity" ADD CONSTRAINT "PropertyAmenity_amenityId_fkey" FOREIGN KEY ("amenityId") REFERENCES "Amenity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PropertyMedia" ADD CONSTRAINT "PropertyMedia_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyDocument" ADD CONSTRAINT "PropertyDocument_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PropertyReport" ADD CONSTRAINT "PropertyReport_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "User_accountStatus_idx" ON "User"("accountStatus");
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_userId_expiresAt_idx" ON "RefreshToken"("userId", "expiresAt");
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");
CREATE UNIQUE INDEX "PropertyCategory_slug_key" ON "PropertyCategory"("slug");
CREATE INDEX "PropertyType_categoryId_idx" ON "PropertyType"("categoryId");
CREATE UNIQUE INDEX "PropertyType_categoryId_slug_key" ON "PropertyType"("categoryId", "slug");
CREATE INDEX "Property_ownerId_lifecycle_createdAt_idx" ON "Property"("ownerId", "lifecycle", "createdAt");
CREATE INDEX "Property_categoryId_typeId_idx" ON "Property"("categoryId", "typeId");
CREATE INDEX "Property_purpose_areaSquareMeters_idx" ON "Property"("purpose", "areaSquareMeters");
CREATE INDEX "PropertyPricing_amount_idx" ON "PropertyPricing"("amount");
CREATE INDEX "PropertyLocation_state_district_city_idx" ON "PropertyLocation"("state", "district", "city");
CREATE INDEX "PropertyLocation_pincode_idx" ON "PropertyLocation"("pincode");
CREATE UNIQUE INDEX "PropertyListing_propertyId_key" ON "PropertyListing"("propertyId");
CREATE INDEX "PropertyListing_status_publishedAt_idx" ON "PropertyListing"("status", "publishedAt");
CREATE INDEX "ListingStatusHistory_listingId_createdAt_idx" ON "ListingStatusHistory"("listingId", "createdAt");
CREATE UNIQUE INDEX "Amenity_slug_key" ON "Amenity"("slug");
CREATE INDEX "Amenity_isActive_name_idx" ON "Amenity"("isActive", "name");
CREATE INDEX "PropertyAmenity_amenityId_propertyId_idx" ON "PropertyAmenity"("amenityId", "propertyId");
CREATE UNIQUE INDEX "PropertyMedia_storageKey_key" ON "PropertyMedia"("storageKey");
CREATE INDEX "PropertyMedia_propertyId_sortOrder_idx" ON "PropertyMedia"("propertyId", "sortOrder");
CREATE UNIQUE INDEX "PropertyDocument_storageKey_key" ON "PropertyDocument"("storageKey");
CREATE INDEX "PropertyDocument_propertyId_createdAt_idx" ON "PropertyDocument"("propertyId", "createdAt");
CREATE INDEX "PropertyReport_propertyId_status_createdAt_idx" ON "PropertyReport"("propertyId", "status", "createdAt");

-- Create role-specific profiles from the existing shared UserProfile table.
CREATE TABLE "BuyerProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "address" VARCHAR(300),
    "state" VARCHAR(100),
    "district" VARCHAR(100),
    "city" VARCHAR(100),
    "pincode" VARCHAR(10),
    "profileImageUrl" VARCHAR(2048),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BuyerProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SellerProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "address" VARCHAR(300),
    "state" VARCHAR(100),
    "district" VARCHAR(100),
    "city" VARCHAR(100),
    "pincode" VARCHAR(10),
    "profileImageUrl" VARCHAR(2048),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SellerProfile_pkey" PRIMARY KEY ("id")
);

INSERT INTO "BuyerProfile" ("userId", "name", "address", "state", "district", "city", "pincode", "profileImageUrl", "createdAt", "updatedAt")
SELECT p."userId", p."name", p."address", p."state", p."district", p."city", p."pincode", p."profileImageUrl", p."createdAt", p."updatedAt"
FROM "UserProfile" p JOIN "User" u ON u."id" = p."userId"
WHERE u."role" = 'BUYER';

INSERT INTO "SellerProfile" ("userId", "name", "address", "state", "district", "city", "pincode", "profileImageUrl", "createdAt", "updatedAt")
SELECT p."userId", p."name", p."address", p."state", p."district", p."city", p."pincode", p."profileImageUrl", p."createdAt", p."updatedAt"
FROM "UserProfile" p JOIN "User" u ON u."id" = p."userId"
WHERE u."role" = 'SELLER';

CREATE UNIQUE INDEX "BuyerProfile_userId_key" ON "BuyerProfile"("userId");
CREATE UNIQUE INDEX "SellerProfile_userId_key" ON "SellerProfile"("userId");
ALTER TABLE "BuyerProfile" ADD CONSTRAINT "BuyerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
