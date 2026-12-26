import { z } from "zod";
import { MAX_PROPERTY_MEDIA_ITEMS } from "../media/media.constants";
import { areaToSquareMeters } from "../../utils/area";

export const areaUnitSchema = z.enum([
  "SQ_METER",
  "SQ_FEET",
  "ACRE",
  "CENT",
  "GROUND",
  "HECTARE",
]);

export const propertyPurposeSchema = z.enum(["SALE", "RENT", "LEASE"]);
export const availabilitySchema = z.enum([
  "AVAILABLE",
  "UNDER_OFFER",
  "UNAVAILABLE",
]);
export const furnishingSchema = z.enum([
  "UNFURNISHED",
  "SEMI_FURNISHED",
  "FURNISHED",
]);
export const rentPeriodSchema = z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
export const possessionStatusSchema = z.enum([
  "READY_TO_MOVE",
  "UNDER_CONSTRUCTION",
  "IMMEDIATE",
]);
export const verificationStatusSchema = z.enum([
  "UNVERIFIED",
  "PENDING",
  "VERIFIED",
]);
export const ownershipTypeSchema = z.enum([
  "FREEHOLD",
  "LEASEHOLD",
  "CO_OPERATIVE",
  "POWER_OF_ATTORNEY",
]);

const nonNegativeInteger = z.number().int().min(0).optional();
const bhkSchema = z.number().int().min(1).max(4).optional();
const nonNegativeNumber = z.number().finite().min(0).max(9_999_999_999.9999).optional();
const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalBoolean = z.boolean().optional();

export const propertyDetailsSchema = z
  .object({
    bhk: bhkSchema,
    bedrooms: nonNegativeInteger,
    bathrooms: nonNegativeInteger,
    balconies: nonNegativeInteger,
    floorNumber: nonNegativeInteger,
    totalFloors: nonNegativeInteger,
    carpetAreaSquareMeters: nonNegativeNumber,
    builtUpAreaSquareMeters: nonNegativeNumber,
    superBuiltUpAreaSquareMeters: nonNegativeNumber,
    furnishing: furnishingSchema.optional(),
    parkingSpaces: nonNegativeInteger,
    buildingAgeYears: nonNegativeInteger,
    maintenanceCharges: nonNegativeNumber,
    apartmentName: optionalText(120),
    lift: optionalBoolean,
    facing: optionalText(30),
    plotAreaSquareMeters: nonNegativeNumber,
    constructionYear: z.number().int().min(1800).max(2200).optional(),
    propertyAgeYears: nonNegativeInteger,
    waterSource: optionalText(100),
    boundaryWall: optionalBoolean,
    plotDimensions: optionalText(100),
    plotWidthMeters: nonNegativeNumber,
    plotLengthMeters: nonNegativeNumber,
    frontageMeters: nonNegativeNumber,
    surveyNumber: optionalText(80),
    subdivisionNumber: optionalText(80),
    layoutName: optionalText(120),
    roadWidthMeters: nonNegativeNumber,
    zoningType: optionalText(100),
    cornerPlot: optionalBoolean,
    approvalStatus: optionalText(80),
    waterAvailable: optionalBoolean,
    electricityAvailable: optionalBoolean,
    soilType: optionalText(100),
    irrigation: optionalText(120),
    borewell: optionalBoolean,
    cropInformation: z.string().trim().max(5000).optional(),
    roadAccess: optionalText(120),
    landClassification: optionalText(100),
    commercialType: optionalText(80),
    buildingType: optionalText(100),
    washrooms: nonNegativeInteger,
    powerCapacityKw: nonNegativeNumber,
    suitableBusinessType: optionalText(150),
    landAreaSquareMeters: nonNegativeNumber,
    truckAccess: optionalBoolean,
    loadingFacilities: optionalBoolean,
    ceilingHeightMeters: nonNegativeNumber,
    waterSupply: optionalBoolean,
    industrialUsage: optionalText(150),
  })
  .strict();

export const propertyLocationSchema = z.object({
  address: z.string().trim().min(3).max(300),
  country: z.string().trim().min(2).max(100).default("India"),
  state: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  locality: z.string().trim().min(2).max(120),
  pincode: z.string().trim().regex(/^[0-9]{5,10}$/),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

const createPropertyLocationSchema = propertyLocationSchema.extend({
  locality: z.string().trim().min(2).max(120).optional(),
});

export const propertyMediaSchema = z.object({
  type: z.enum(["IMAGE", "VIDEO"]),
  url: z
    .string()
    .url()
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value), "Media URL must use HTTP or HTTPS"),
  altText: z.string().trim().max(200).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

const amenitiesSchema = z
  .array(z.string().trim().min(1).max(100))
  .max(50)
  .refine(
    (items) => new Set(items.map((item) => item.toLowerCase())).size === items.length,
    { message: "Amenities must be unique" }
  );

const createPropertyObjectSchema = z
  .object({
    categoryName: z.string().trim().min(1).max(80),
    typeName: z.string().trim().min(1).max(80),
    slug: z.string().trim().min(1).max(220).optional(),
    title: z.string().trim().min(5).max(180),
    description: z.string().trim().min(20).max(10000),
    purpose: propertyPurposeSchema,
    availability: availabilitySchema.default("AVAILABLE"),
    possessionStatus: possessionStatusSchema.default("READY_TO_MOVE"),
    verificationStatus: verificationStatusSchema.default("UNVERIFIED"),
    ownershipType: ownershipTypeSchema.optional(),
    areaValue: z.number().finite().positive().max(9_999_999_999.9999),
    areaUnit: areaUnitSchema,
    price: z.number().finite().positive().max(99_999_999_999_999.99),
    currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
    priceNegotiable: z.boolean().default(false),
    rentPeriod: z.union([rentPeriodSchema, z.null()]).optional(),
    deposit: z.number().finite().min(0).max(99_999_999_999_999.99).optional(),
    location: createPropertyLocationSchema,
    details: propertyDetailsSchema.default({}),
    amenities: amenitiesSchema.default([]),
    media: z.array(propertyMediaSchema).max(MAX_PROPERTY_MEDIA_ITEMS).default([]),
    publish: z.boolean().default(false),
  })
  .strict();

const createPropertyWithRentTermsSchema = createPropertyObjectSchema.superRefine(
  (value, context) => {
    if (
      value.purpose === "SALE" &&
      value.rentPeriod !== undefined &&
      value.rentPeriod !== null
    ) {
      context.addIssue({
        code: "custom",
        message: "rentPeriod must be omitted or null for SALE properties",
        path: ["rentPeriod"],
      });
    }

    if (value.purpose === "RENT" && value.rentPeriod == null) {
      context.addIssue({
        code: "custom",
        message: "rentPeriod is required for RENT properties",
        path: ["rentPeriod"],
      });
    }

    if (value.purpose === "LEASE" && value.rentPeriod === null) {
      context.addIssue({
        code: "custom",
        message: "rentPeriod must be a valid period when provided for LEASE properties",
        path: ["rentPeriod"],
      });
    }
  }
);

const normalizeAreaUnit = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toUpperCase();
  const aliases: Record<string, string> = {
    SQFT: "SQ_FEET",
    SQ_FT: "SQ_FEET",
    "SQ.FT": "SQ_FEET",
    "SQ.FT.": "SQ_FEET",
    SQM: "SQ_METER",
    SQMT: "SQ_METER",
    "SQ.M": "SQ_METER",
    "SQ.M.": "SQ_METER",
    GROUNDS: "GROUND",
  };
  return aliases[normalized] ?? normalized;
};

const normalizeCreatePayload = (input: unknown): unknown => {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }

  const source = input as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...source };

  normalized.categoryName =
    source.categoryName ?? source.categorySlug ?? source.category;
  normalized.typeName =
    source.typeName ?? source.typeSlug ?? source.propertyType;
  normalized.purpose =
    typeof source.purpose === "string" &&
    source.purpose.trim().toUpperCase() === "BUY"
      ? "SALE"
      : source.purpose;
  normalized.areaValue = source.areaValue ?? source.area;
  normalized.areaUnit = normalizeAreaUnit(source.areaUnit);
  normalized.priceNegotiable =
    source.priceNegotiable ?? source.negotiable ?? false;
  normalized.currency =
    typeof source.currency === "string"
      ? source.currency.trim().toUpperCase()
      : "INR";

  for (const alias of [
    "categorySlug",
    "typeSlug",
    "category",
    "propertyType",
    "area",
    "negotiable",
  ]) {
    delete normalized[alias];
  }

  const parsedAreaUnit = areaUnitSchema.safeParse(
    normalizeAreaUnit(source.areaUnit)
  );
  const areaUnit = parsedAreaUnit.success
    ? parsedAreaUnit.data
    : "SQ_METER";

  if (
    typeof source.location === "object" &&
    source.location !== null &&
    !Array.isArray(source.location)
  ) {
    const location = { ...(source.location as Record<string, unknown>) };
    location.address = location.address ?? location.addressLine;
    delete location.addressLine;
    normalized.location = location;
  }

  if (
    typeof source.details === "object" &&
    source.details !== null &&
    !Array.isArray(source.details)
  ) {
    const details = { ...(source.details as Record<string, unknown>) };
    const aliases: Record<string, string> = {
      carpetArea: "carpetAreaSquareMeters",
      builtUpArea: "builtUpAreaSquareMeters",
      superBuiltUpArea: "superBuiltUpAreaSquareMeters",
      plotArea: "plotAreaSquareMeters",
      landArea: "landAreaSquareMeters",
      buildingAge: "buildingAgeYears",
      irrigationType: "irrigation",
    };

    for (const [alias, field] of Object.entries(aliases)) {
      if (details[field] === undefined && details[alias] !== undefined) {
        const value = details[alias];
        details[field] =
          typeof value === "number" &&
          [
            "carpetAreaSquareMeters",
            "builtUpAreaSquareMeters",
            "superBuiltUpAreaSquareMeters",
            "plotAreaSquareMeters",
            "landAreaSquareMeters",
          ].includes(field)
            ? areaToSquareMeters(value, areaUnit)
            : value;
      }
      delete details[alias];
    }

    if (typeof details.roadAccess === "boolean") {
      details.roadAccess = details.roadAccess ? "Available" : "No access";
    }
    normalized.details = details;
  }

  return normalized;
};

export const createPropertySchema = z.preprocess(
  normalizeCreatePayload,
  createPropertyWithRentTermsSchema
);

export const updatePropertySchema = z
  .object({
    slug: z.string().trim().min(1).max(220).optional(),
    title: z.string().trim().min(5).max(180).optional(),
    description: z.string().trim().min(20).max(10000).optional(),
    purpose: propertyPurposeSchema.optional(),
    availability: availabilitySchema.optional(),
    possessionStatus: possessionStatusSchema.optional(),
    verificationStatus: verificationStatusSchema.optional(),
    ownershipType: ownershipTypeSchema.optional(),
    areaValue: z.number().finite().positive().max(9_999_999_999.9999).optional(),
    areaUnit: areaUnitSchema.optional(),
    price: z.number().finite().positive().max(99_999_999_999_999.99).optional(),
    currency: z.string().regex(/^[A-Z]{3}$/).optional(),
    priceNegotiable: z.boolean().optional(),
    rentPeriod: z.union([rentPeriodSchema, z.null()]).optional(),
    deposit: z.number().finite().min(0).max(99_999_999_999_999.99).optional(),
    location: propertyLocationSchema.partial().optional(),
    details: propertyDetailsSchema.optional(),
    amenities: amenitiesSchema.optional(),
    media: z.array(propertyMediaSchema).max(MAX_PROPERTY_MEDIA_ITEMS).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one property field must be provided",
  })
  .refine(
    (value) => (value.areaValue === undefined) === (value.areaUnit === undefined),
    { message: "areaValue and areaUnit must be updated together" }
  )
  .refine(
    (value) =>
      value.purpose !== "SALE" ||
      value.rentPeriod === undefined ||
      value.rentPeriod === null,
    {
      message: "rentPeriod must be omitted or null for SALE properties",
      path: ["rentPeriod"],
    }
  )
  .refine(
    (value) => value.rentPeriod !== null || value.purpose === "SALE",
    {
      message: "rentPeriod must be a valid period when provided for RENT or LEASE properties",
      path: ["rentPeriod"],
    }
  );

const queryNumber = z.coerce.number().finite().min(0).max(99_999_999_999_999.99);
const optionalQueryText = z.string().trim().min(1).max(120).optional();
const optionalQueryNumber = queryNumber.optional();
const queryCatalogName = z.string().trim().min(1).max(100).optional();
const querySlug = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .transform((value) => value.toLowerCase().replace(/_/g, "-"));
const queryAreaUnitSchema = z.preprocess(normalizeAreaUnit, areaUnitSchema);

export const propertySearchSchema = z
  .object({
    purpose: propertyPurposeSchema.optional(),
    transactionType: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim().toUpperCase() === "BUY"
          ? "SALE"
          : value,
      propertyPurposeSchema.optional()
    ),
    keyword: optionalQueryText,
    location: optionalQueryText,
    categoryName: queryCatalogName,
    categoryId: z.coerce.number().int().positive().optional(),
    typeName: queryCatalogName,
    propertyTypeId: z.coerce.number().int().positive().optional(),
    category: querySlug.optional(),
    type: querySlug.optional(),
    country: optionalQueryText,
    state: optionalQueryText,
    district: optionalQueryText,
    city: optionalQueryText,
    locality: optionalQueryText,
    pincode: z.string().trim().regex(/^[0-9]{5,10}$/).optional(),
    latitude: z.coerce.number().finite().min(-90).max(90).optional(),
    longitude: z.coerce.number().finite().min(-180).max(180).optional(),
    radius: z.coerce.number().finite().min(0.1).max(500).optional(),
    minPrice: optionalQueryNumber,
    maxPrice: optionalQueryNumber,
    pricePeriod: rentPeriodSchema.optional(),
    minArea: optionalQueryNumber,
    maxArea: optionalQueryNumber,
    areaUnit: queryAreaUnitSchema.default("SQ_METER"),
    bhk: z.coerce.number().int().min(0).max(20).optional(),
    bedrooms: z.coerce.number().int().min(0).max(50).optional(),
    minBedrooms: z.coerce.number().int().min(0).max(50).optional(),
    maxBedrooms: z.coerce.number().int().min(0).max(50).optional(),
    bathrooms: z.coerce.number().int().min(0).max(20).optional(),
    balconies: z.coerce.number().int().min(0).max(20).optional(),
    floorNumber: z.coerce.number().int().min(-10).max(500).optional(),
    totalFloors: z.coerce.number().int().min(0).max(500).optional(),
    propertyAge: z.coerce.number().int().min(0).max(300).optional(),
    maxPropertyAge: z.coerce.number().int().min(0).max(300).optional(),
    furnishingStatus: furnishingSchema.optional(),
    facing: z.string().trim().min(1).max(30).optional(),
    approvalStatus: z.string().trim().min(1).max(80).optional(),
    landApprovalStatus: z.string().trim().min(1).max(80).optional(),
    landType: z.string().trim().min(1).max(80).optional(),
    roadWidth: z.coerce.number().finite().min(0).max(100000).optional(),
    frontage: z.coerce.number().finite().min(0).max(100000).optional(),
    zoningType: z.string().trim().min(1).max(100).optional(),
    buildingType: z.string().trim().min(1).max(100).optional(),
    powerCapacity: z.coerce.number().finite().min(0).max(1000000).optional(),
    ceilingHeight: z.coerce.number().finite().min(0).max(100000).optional(),
    parkingSpaces: z.coerce.number().int().min(0).max(100000).optional(),
    loadingFacilities: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
    industrialUsage: z.string().trim().min(1).max(150).optional(),
    furnishing: furnishingSchema.optional(),
    parking: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
    amenities: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((value) => {
        if (value === undefined) return [];
        return (Array.isArray(value) ? value : value.split(","))
          .map((item) => item.trim())
          .filter(Boolean);
      })
      .pipe(z.array(z.string().min(1).max(100)).max(50)),
    possessionStatus: possessionStatusSchema.optional(),
    ownershipType: ownershipTypeSchema.optional(),
    verificationStatus: verificationStatusSchema.optional(),
    postedWithin: z.coerce.number().int().min(1).max(3650).optional(),
    availability: availabilitySchema.optional(),
    listedAfter: z.string().datetime().optional(),
    listedBefore: z.string().datetime().optional(),
    sortBy: z.enum(["price", "createdAt", "area"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
    sort: z.enum(["LATEST", "OLDEST", "PRICE_ASC", "PRICE_DESC", "AREA_ASC", "AREA_DESC", "RELEVANCE"]).default("LATEST"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine(
    (value) => value.sortOrder === undefined || value.sortBy !== undefined,
    {
      message: "sortBy is required when sortOrder is provided",
      path: ["sortBy"],
    }
  )
  .refine(
    (value) =>
      value.minPrice === undefined ||
      value.maxPrice === undefined ||
      value.minPrice <= value.maxPrice,
    { message: "minPrice cannot be greater than maxPrice" }
  )
  .refine(
    (value) =>
      value.minArea === undefined ||
      value.maxArea === undefined ||
      value.minArea <= value.maxArea,
    { message: "minArea cannot be greater than maxArea" }
  )
  .refine(
    (value) =>
      value.listedAfter === undefined ||
      value.listedBefore === undefined ||
      value.listedAfter <= value.listedBefore,
    { message: "listedAfter cannot be later than listedBefore" }
  )
  .refine(
    (value) =>
      (value.latitude === undefined) === (value.longitude === undefined),
    { message: "latitude and longitude must be provided together", path: ["latitude"] }
  )
  .refine(
    (value) =>
      value.radius === undefined ||
      (value.latitude !== undefined && value.longitude !== undefined),
    { message: "radius requires latitude and longitude", path: ["radius"] }
  )
  .refine(
    (value) =>
      value.minBedrooms === undefined ||
      value.maxBedrooms === undefined ||
      value.minBedrooms <= value.maxBedrooms,
    { message: "minBedrooms cannot be greater than maxBedrooms" }
  );

export const updateListingStatusSchema = z.object({
  status: z.enum(["PUBLISHED", "PAUSED", "SOLD", "RENTED", "LEASED"]),
});

export const nearbyPropertySchema = z
  .object({
    latitude: z.coerce.number().finite().min(-90).max(90),
    longitude: z.coerce.number().finite().min(-180).max(180),
    radius: z.coerce.number().finite().min(0.1).max(500).default(10),
    transactionType: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim().toUpperCase() === "BUY"
          ? "SALE"
          : value,
      propertyPurposeSchema.optional()
    ),
    purpose: propertyPurposeSchema.optional(),
    categoryName: queryCatalogName,
    categoryId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const searchSuggestionsSchema = z
  .object({
    q: z.string().trim().min(1).max(120),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
export type PropertySearchInput = z.infer<typeof propertySearchSchema>;
export type PropertyDetailsInput = z.infer<typeof propertyDetailsSchema>;
