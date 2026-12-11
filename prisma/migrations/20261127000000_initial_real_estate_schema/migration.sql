-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AreaUnit" AS ENUM ('SQ_METER', 'SQ_FEET', 'ACRE', 'CENT', 'HECTARE');

-- CreateEnum
CREATE TYPE "PropertyPurpose" AS ENUM ('SALE', 'RENT', 'LEASE');

-- CreateEnum
CREATE TYPE "PropertyLifecycle" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'PAUSED', 'SOLD', 'RENTED', 'LEASED');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'UNDER_OFFER', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');

-- CreateEnum
CREATE TYPE "PropertyDocumentType" AS ENUM ('TITLE_DEED', 'TAX_RECEIPT', 'APPROVAL', 'NO_OBJECTION_CERTIFICATE', 'ENCUMBRANCE_CERTIFICATE', 'FLOOR_PLAN', 'OTHER');

-- CreateEnum
CREATE TYPE "PropertyReportReason" AS ENUM ('INACCURATE_INFORMATION', 'SUSPECTED_FRAUD', 'DUPLICATE_LISTING', 'INAPPROPRIATE_CONTENT', 'PROPERTY_UNAVAILABLE', 'OTHER');

-- CreateEnum
CREATE TYPE "PropertyReportStatus" AS ENUM ('PENDING', 'REVIEWED', 'DISMISSED', 'ACTIONED');

-- CreateEnum
CREATE TYPE "Furnishing" AS ENUM ('UNFURNISHED', 'SEMI_FURNISHED', 'FURNISHED');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'DEACTIVATED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "userId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "address" VARCHAR(300) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "district" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "pincode" VARCHAR(10) NOT NULL,
    "profileImageUrl" VARCHAR(2048),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyCategory" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyType" (
    "id" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Property" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "typeId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "purpose" "PropertyPurpose" NOT NULL,
    "areaValue" DECIMAL(14,4) NOT NULL,
    "areaUnit" "AreaUnit" NOT NULL,
    "areaSquareMeters" DECIMAL(18,4) NOT NULL,
    "lifecycle" "PropertyLifecycle" NOT NULL DEFAULT 'ACTIVE',
    "availability" "AvailabilityStatus" NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyPricing" (
    "propertyId" UUID NOT NULL,
    "amount" DECIMAL(16,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "negotiable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyPricing_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "PropertyLocation" (
    "propertyId" UUID NOT NULL,
    "address" VARCHAR(300) NOT NULL,
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "state" VARCHAR(100) NOT NULL,
    "district" VARCHAR(100) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "locality" VARCHAR(120) NOT NULL,
    "pincode" VARCHAR(10) NOT NULL,
    "latitude" DECIMAL(10,7),
    "longitude" DECIMAL(10,7),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyLocation_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "PropertyListing" (
    "id" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropertyListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListingStatusHistory" (
    "id" UUID NOT NULL,
    "listingId" UUID NOT NULL,
    "from" "ListingStatus",
    "to" "ListingStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApartmentDetails" (
    "propertyId" UUID NOT NULL,
    "bhk" INTEGER,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "balconies" INTEGER,
    "floorNumber" INTEGER,
    "totalFloors" INTEGER,
    "carpetAreaSquareMeters" DECIMAL(14,4),
    "builtUpAreaSquareMeters" DECIMAL(14,4),
    "superBuiltUpAreaSquareMeters" DECIMAL(14,4),
    "furnishing" "Furnishing",
    "parkingSpaces" INTEGER,
    "buildingAgeYears" INTEGER,
    "maintenanceCharges" DECIMAL(12,2),
    "apartmentName" VARCHAR(120),
    "lift" BOOLEAN,

    CONSTRAINT "ApartmentDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "HouseDetails" (
    "propertyId" UUID NOT NULL,
    "bhk" INTEGER,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "totalFloors" INTEGER,
    "plotAreaSquareMeters" DECIMAL(14,4),
    "builtUpAreaSquareMeters" DECIMAL(14,4),
    "parkingSpaces" INTEGER,
    "furnishing" "Furnishing",
    "constructionYear" INTEGER,
    "propertyAgeYears" INTEGER,
    "waterSource" VARCHAR(100),
    "facing" VARCHAR(30),
    "boundaryWall" BOOLEAN,

    CONSTRAINT "HouseDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "LandDetails" (
    "propertyId" UUID NOT NULL,
    "plotDimensions" VARCHAR(100),
    "plotWidthMeters" DECIMAL(12,4),
    "plotLengthMeters" DECIMAL(12,4),
    "surveyNumber" VARCHAR(80),
    "subdivisionNumber" VARCHAR(80),
    "layoutName" VARCHAR(120),
    "roadWidthMeters" DECIMAL(10,3),
    "facing" VARCHAR(30),
    "cornerPlot" BOOLEAN,
    "boundaryWall" BOOLEAN,
    "approvalStatus" VARCHAR(80),
    "waterAvailable" BOOLEAN,
    "electricityAvailable" BOOLEAN,

    CONSTRAINT "LandDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "AgriculturalDetails" (
    "propertyId" UUID NOT NULL,
    "surveyNumber" VARCHAR(80),
    "soilType" VARCHAR(100),
    "irrigation" VARCHAR(120),
    "waterSource" VARCHAR(100),
    "borewell" BOOLEAN,
    "electricityAvailable" BOOLEAN,
    "cropInformation" TEXT,
    "roadAccess" VARCHAR(120),
    "landClassification" VARCHAR(100),

    CONSTRAINT "AgriculturalDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "CommercialDetails" (
    "propertyId" UUID NOT NULL,
    "commercialType" VARCHAR(80),
    "carpetAreaSquareMeters" DECIMAL(14,4),
    "builtUpAreaSquareMeters" DECIMAL(14,4),
    "floorNumber" INTEGER,
    "totalFloors" INTEGER,
    "parkingSpaces" INTEGER,
    "furnishing" "Furnishing",
    "washrooms" INTEGER,
    "powerCapacityKw" DECIMAL(12,3),
    "suitableBusinessType" VARCHAR(150),

    CONSTRAINT "CommercialDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "IndustrialDetails" (
    "propertyId" UUID NOT NULL,
    "landAreaSquareMeters" DECIMAL(14,4),
    "builtUpAreaSquareMeters" DECIMAL(14,4),
    "powerCapacityKw" DECIMAL(12,3),
    "truckAccess" BOOLEAN,
    "loadingFacilities" BOOLEAN,
    "ceilingHeightMeters" DECIMAL(10,3),
    "roadWidthMeters" DECIMAL(10,3),
    "waterSupply" BOOLEAN,
    "industrialUsage" VARCHAR(150),

    CONSTRAINT "IndustrialDetails_pkey" PRIMARY KEY ("propertyId")
);

-- CreateTable
CREATE TABLE "Amenity" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Amenity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyAmenity" (
    "propertyId" UUID NOT NULL,
    "amenityId" UUID NOT NULL,

    CONSTRAINT "PropertyAmenity_pkey" PRIMARY KEY ("propertyId","amenityId")
);

-- CreateTable
CREATE TABLE "PropertyMedia" (
    "id" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "type" "MediaType" NOT NULL,
    "url" VARCHAR(2048) NOT NULL,
    "storageKey" VARCHAR(255),
    "mimeType" VARCHAR(100),
    "altText" VARCHAR(200),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PropertyMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyDocument" (
    "id" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "documentType" "PropertyDocumentType" NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PropertyDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropertyReport" (
    "id" UUID NOT NULL,
    "propertyId" UUID NOT NULL,
    "reason" "PropertyReportReason" NOT NULL,
    "details" VARCHAR(2000),
    "reporterEmail" VARCHAR(320),
    "status" "PropertyReportStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PropertyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_accountStatus_idx" ON "User"("accountStatus");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_expiresAt_idx" ON "RefreshToken"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyCategory_slug_key" ON "PropertyCategory"("slug");

-- CreateIndex
CREATE INDEX "PropertyType_categoryId_idx" ON "PropertyType"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyType_categoryId_slug_key" ON "PropertyType"("categoryId", "slug");

-- CreateIndex
CREATE INDEX "Property_ownerId_lifecycle_createdAt_idx" ON "Property"("ownerId", "lifecycle", "createdAt");

-- CreateIndex
CREATE INDEX "Property_categoryId_typeId_idx" ON "Property"("categoryId", "typeId");

-- CreateIndex
CREATE INDEX "Property_purpose_areaSquareMeters_idx" ON "Property"("purpose", "areaSquareMeters");

-- CreateIndex
CREATE INDEX "PropertyPricing_amount_idx" ON "PropertyPricing"("amount");

-- CreateIndex
CREATE INDEX "PropertyLocation_state_district_city_idx" ON "PropertyLocation"("state", "district", "city");

-- CreateIndex
CREATE INDEX "PropertyLocation_pincode_idx" ON "PropertyLocation"("pincode");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyListing_propertyId_key" ON "PropertyListing"("propertyId");

-- CreateIndex
CREATE INDEX "PropertyListing_status_publishedAt_idx" ON "PropertyListing"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "ListingStatusHistory_listingId_createdAt_idx" ON "ListingStatusHistory"("listingId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Amenity_slug_key" ON "Amenity"("slug");

-- CreateIndex
CREATE INDEX "Amenity_isActive_name_idx" ON "Amenity"("isActive", "name");

-- CreateIndex
CREATE INDEX "PropertyAmenity_amenityId_propertyId_idx" ON "PropertyAmenity"("amenityId", "propertyId");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyMedia_storageKey_key" ON "PropertyMedia"("storageKey");

-- CreateIndex
CREATE INDEX "PropertyMedia_propertyId_sortOrder_idx" ON "PropertyMedia"("propertyId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "PropertyDocument_storageKey_key" ON "PropertyDocument"("storageKey");

-- CreateIndex
CREATE INDEX "PropertyDocument_propertyId_createdAt_idx" ON "PropertyDocument"("propertyId", "createdAt");

-- CreateIndex
CREATE INDEX "PropertyReport_propertyId_status_createdAt_idx" ON "PropertyReport"("propertyId", "status", "createdAt");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyType" ADD CONSTRAINT "PropertyType_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PropertyCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PropertyCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Property" ADD CONSTRAINT "Property_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "PropertyType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyPricing" ADD CONSTRAINT "PropertyPricing_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyLocation" ADD CONSTRAINT "PropertyLocation_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyListing" ADD CONSTRAINT "PropertyListing_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingStatusHistory" ADD CONSTRAINT "ListingStatusHistory_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "PropertyListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApartmentDetails" ADD CONSTRAINT "ApartmentDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseDetails" ADD CONSTRAINT "HouseDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandDetails" ADD CONSTRAINT "LandDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgriculturalDetails" ADD CONSTRAINT "AgriculturalDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommercialDetails" ADD CONSTRAINT "CommercialDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IndustrialDetails" ADD CONSTRAINT "IndustrialDetails_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyAmenity" ADD CONSTRAINT "PropertyAmenity_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyAmenity" ADD CONSTRAINT "PropertyAmenity_amenityId_fkey" FOREIGN KEY ("amenityId") REFERENCES "Amenity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyMedia" ADD CONSTRAINT "PropertyMedia_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyDocument" ADD CONSTRAINT "PropertyDocument_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropertyReport" ADD CONSTRAINT "PropertyReport_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;
