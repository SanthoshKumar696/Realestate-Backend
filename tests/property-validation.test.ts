import assert from "node:assert/strict";
import test from "node:test";
import { areaToSquareMeters } from "../src/utils/area";
import { HttpError } from "../src/utils/http-error";
import { parse } from "../src/utils/parse";
import { loginSchema } from "../src/modules/auth/auth.validation";
import { prisma } from "../src/config/database";
import {
  createPropertySchema,
  propertySearchSchema,
  updatePropertySchema,
} from "../src/modules/properties/property.validation";
import {
  buildPropertySearchOrderBy,
  buildPropertySearchPagination,
  buildPropertySearchWhere,
  propertyRepository,
} from "../src/modules/properties/property.repository";
import { publicPropertyRouter } from "../src/modules/properties/property.routes";

const validPayload = {
  categoryName: "Residential",
  typeName: "Apartment",
  title: "Test apartment listing",
  description: "A valid property description for validation tests.",
  purpose: "SALE",
  areaValue: 1250,
  areaUnit: "SQ_FEET",
  price: 125000,
  location: {
    address: "10 Test Street",
    state: "Karnataka",
    district: "Bengaluru Urban",
    city: "Bengaluru",
    pincode: "560066",
  },
};

test("creation accepts omitted optional details, amenities and media", () => {
  const parsed = createPropertySchema.parse(validPayload);

  assert.deepEqual(parsed.details, {});
  assert.deepEqual(parsed.amenities, []);
  assert.deepEqual(parsed.media, []);
  assert.equal(parsed.location.country, "India");
  assert.equal(parsed.location.locality, undefined);
});

test("creation still accepts an explicitly supplied location locality", () => {
  const parsed = createPropertySchema.parse({
    ...validPayload,
    location: { ...validPayload.location, locality: "Whitefield" },
  });
  assert.equal(parsed.location.locality, "Whitefield");
});

test("creation accepts empty details, amenities and media values", () => {
  const parsed = createPropertySchema.parse({
    ...validPayload,
    details: {},
    amenities: [],
    media: [],
  });

  assert.deepEqual(parsed.details, {});
  assert.deepEqual(parsed.amenities, []);
  assert.deepEqual(parsed.media, []);
});

test("creation keeps accepting legacy category and type slug request fields", () => {
  const { categoryName, typeName, ...payload } = validPayload;
  const parsed = createPropertySchema.parse({
    ...payload,
    categorySlug: "residential",
    typeSlug: "apartment",
  });

  assert.equal(parsed.categoryName, "residential");
  assert.equal(parsed.typeName, "apartment");
});

test("BHK is limited to the supported 1-4 range", () => {
  for (const bhk of [1, 2, 3, 4]) {
    const result = createPropertySchema.safeParse({
      ...validPayload,
      details: { bhk },
    });
    assert.equal(result.success, true);
  }

  for (const bhk of [0, 5, 1.5]) {
    const result = createPropertySchema.safeParse({
      ...validPayload,
      details: { bhk },
    });
    assert.equal(result.success, false);
  }
});

test("rent period validation depends on property purpose", () => {
  assert.equal(createPropertySchema.safeParse(validPayload).success, true);
  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, rentPeriod: null }).success,
    true
  );
  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, rentPeriod: "MONTHLY" }).success,
    false
  );

  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, purpose: "RENT" }).success,
    false
  );
  assert.equal(
    createPropertySchema.safeParse({
      ...validPayload,
      purpose: "RENT",
      rentPeriod: null,
    }).success,
    false
  );

  for (const rentPeriod of ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]) {
    assert.equal(
      createPropertySchema.safeParse({
        ...validPayload,
        purpose: "RENT",
        rentPeriod,
      }).success,
      true,
      rentPeriod
    );
  }

  const rental = createPropertySchema.parse({
    ...validPayload,
    purpose: "RENT",
    rentPeriod: "MONTHLY",
    deposit: 50000,
  });
  assert.equal(rental.rentPeriod, "MONTHLY");
  assert.equal(rental.deposit, 50000);

  const lease = createPropertySchema.parse({
    ...validPayload,
    purpose: "LEASE",
    rentPeriod: "YEARLY",
  });
  assert.equal(lease.rentPeriod, "YEARLY");
  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, purpose: "LEASE" }).success,
    true
  );
  assert.equal(
    createPropertySchema.safeParse({
      ...validPayload,
      purpose: "LEASE",
      rentPeriod: null,
    }).success,
    false
  );
});

test("property updates allow null rentPeriod only when switching to sale", () => {
  assert.equal(
    updatePropertySchema.safeParse({ purpose: "SALE", rentPeriod: null }).success,
    true
  );
  assert.equal(
    updatePropertySchema.safeParse({ purpose: "SALE", rentPeriod: "MONTHLY" }).success,
    false
  );
  assert.equal(
    updatePropertySchema.safeParse({ rentPeriod: null }).success,
    false
  );
});

test("area conversions preserve the specified land measurements", () => {
  assert.equal(Number(areaToSquareMeters(1, "SQ_METER").toFixed(4)), 1);
  assert.equal(Number(areaToSquareMeters(2400, "SQ_FEET").toFixed(4)), 222.9673);
  assert.equal(Number(areaToSquareMeters(2.5, "ACRE").toFixed(4)), 10117.1411);
  assert.equal(Number(areaToSquareMeters(25, "CENT").toFixed(4)), 1011.7141);
  assert.equal(Number(areaToSquareMeters(1, "GROUND").toFixed(4)), 222.9673);
  assert.equal(Number(areaToSquareMeters(10890, "SQ_FEET").toFixed(4)), 1011.7141);
  assert.equal(Number(areaToSquareMeters(1, "HECTARE").toFixed(4)), 10000);
});

test("area unit aliases accept common square units and grounds", () => {
  for (const [areaUnit, expected] of [
    ["sq.ft", "SQ_FEET"],
    ["sq.m", "SQ_METER"],
    ["grounds", "GROUND"],
  ]) {
    const parsed = createPropertySchema.parse({ ...validPayload, areaUnit });
    assert.equal(parsed.areaUnit, expected);
  }
});

test("required price, area, type and location fields are validated", () => {
  for (const field of [
    "categoryName",
    "typeName",
    "title",
    "price",
    "areaValue",
    "areaUnit",
    "location",
  ]) {
    const payload = { ...validPayload };
    delete (payload as Record<string, unknown>)[field];
    assert.equal(createPropertySchema.safeParse(payload).success, false, field);
  }

  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, price: -1 }).success,
    false
  );
  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, areaValue: 0 }).success,
    false
  );
  assert.equal(
    createPropertySchema.safeParse({ ...validPayload, areaUnit: "INVALID" }).success,
    false
  );
  assert.equal(
    createPropertySchema.safeParse({
      ...validPayload,
      location: { ...validPayload.location, pincode: "12A" },
    }).success,
    false
  );
});

test("user-facing validation errors explain missing and invalid fields", () => {
  let loginError: unknown;
  try {
    parse(loginSchema, { email: "not-an-email", password: "" }, { userFacing: true });
  } catch (error) {
    loginError = error;
  }

  assert.ok(loginError instanceof HttpError);
  assert.equal(loginError.message, "Please review the listed fields");
  assert.deepEqual(loginError.errors, [
    "email must be a valid email address",
    "password must contain at least 1 character",
  ]);

  let propertyError: unknown;
  try {
    parse(createPropertySchema, {}, { userFacing: true });
  } catch (error) {
    propertyError = error;
  }

  assert.ok(propertyError instanceof HttpError);
  assert.equal(propertyError.message, "Please review the listed fields");
  assert.ok(propertyError.errors.includes("title is required"));
  assert.ok(propertyError.errors.includes("location is required"));

  let unitError: unknown;
  try {
    parse(
      createPropertySchema,
      { ...validPayload, areaUnit: "SQ_YARD" },
      { userFacing: true }
    );
  } catch (error) {
    unitError = error;
  }

  assert.ok(unitError instanceof HttpError);
  assert.ok(
    unitError.errors.some((error) =>
      error.startsWith("areaUnit must be one of: ")
    )
  );
});

test("public property search combines location, category, type, purpose and price filters", () => {
  const input = propertySearchSchema.parse({
    location: " Ranipet ",
    categoryName: "Residential",
    typeName: "Apartment",
    purpose: "SALE",
    minPrice: "1000000",
    maxPrice: "5000000",
    page: "1",
    limit: "10",
  });
  const where = buildPropertySearchWhere(input);
  const filters = JSON.stringify(where.AND);

  assert.equal(where.lifecycle, "ACTIVE");
  assert.equal(where.availability, "AVAILABLE");
  assert.equal(where.purpose, "SALE");
  assert.deepEqual(where.pricing, {
    is: { amount: { gte: 1000000, lte: 5000000 } },
  });
  assert.match(filters, /Ranipet/);
  assert.match(filters, /Residential/);
  assert.match(filters, /Apartment/);
  assert.match(filters, /address/);
  assert.match(filters, /locality/);
  assert.match(filters, /pincode/);

  const rentRange = buildPropertySearchWhere(
    propertySearchSchema.parse({
      location: "Ranipet",
      typeName: "Apartment",
      purpose: "RENT",
      minPrice: "10000",
      maxPrice: "25000",
    })
  );
  assert.equal(rentRange.purpose, "RENT");
  assert.deepEqual(rentRange.pricing, {
    is: { amount: { gte: 10000, lte: 25000 } },
  });
  assert.match(JSON.stringify(rentRange.AND), /Ranipet/);
  assert.match(JSON.stringify(rentRange.AND), /Apartment/);
});

test("property search supports category-only and type-only name filters", () => {
  const categoryOnly = buildPropertySearchWhere(
    propertySearchSchema.parse({ categoryName: "Residential" })
  );
  const typeOnly = buildPropertySearchWhere(
    propertySearchSchema.parse({ typeName: "Apartment" })
  );

  assert.match(JSON.stringify(categoryOnly.AND), /Residential/);
  assert.match(JSON.stringify(typeOnly.AND), /Apartment/);

  const agriculturalLand = buildPropertySearchWhere(
    propertySearchSchema.parse({
      location: "Vellore",
      typeName: "Agricultural Land",
      purpose: "SALE",
    })
  );
  assert.equal(agriculturalLand.purpose, "SALE");
  assert.match(JSON.stringify(agriculturalLand.AND), /Vellore/);
  assert.match(JSON.stringify(agriculturalLand.AND), /Agricultural Land/);
});

test("property search validates purposes, non-negative price ranges and sorting", () => {
  for (const purpose of ["SALE", "RENT", "LEASE"]) {
    assert.equal(
      propertySearchSchema.safeParse({ purpose }).success,
      true,
      purpose
    );
  }
  assert.equal(
    propertySearchSchema.safeParse({ purpose: "BUY" }).success,
    false
  );
  assert.equal(
    propertySearchSchema.safeParse({ minPrice: "-1" }).success,
    false
  );
  assert.equal(
    propertySearchSchema.safeParse({ minPrice: "500", maxPrice: "100" }).success,
    false
  );
  assert.equal(
    propertySearchSchema.safeParse({ sortBy: "arbitraryField" }).success,
    false
  );

  assert.deepEqual(
    buildPropertySearchOrderBy(
      propertySearchSchema.parse({ sortBy: "price", sortOrder: "asc" })
    ),
    [{ pricing: { amount: "asc" } }, { createdAt: "desc" }]
  );
  assert.deepEqual(
    buildPropertySearchOrderBy(
      propertySearchSchema.parse({ sortBy: "price", sortOrder: "desc" })
    ),
    [{ pricing: { amount: "desc" } }, { createdAt: "desc" }]
  );
  assert.deepEqual(
    buildPropertySearchOrderBy(
      propertySearchSchema.parse({ sortBy: "createdAt", sortOrder: "asc" })
    ),
    [{ createdAt: "asc" }]
  );
  assert.deepEqual(
    buildPropertySearchOrderBy(
      propertySearchSchema.parse({ sortBy: "createdAt", sortOrder: "desc" })
    ),
    [{ createdAt: "desc" }]
  );
  assert.equal(
    propertySearchSchema.safeParse({ sortOrder: "asc" }).success,
    false
  );
});

test("property search applies area, room, furnishing, amenity and availability filters", () => {
  const input = propertySearchSchema.parse({
    bhk: "2",
    bedrooms: "2",
    bathrooms: "1",
    furnishingStatus: "FURNISHED",
    minArea: "1000",
    maxArea: "2000",
    areaUnit: "SQ_FEET",
    amenities: "Balcony,Gym",
    availability: "UNDER_OFFER",
    listedAfter: "2026-01-01T00:00:00.000Z",
  });
  const where = buildPropertySearchWhere(input);

  assert.equal(where.availability, "UNDER_OFFER");
  assert.equal(where.areaSquareMeters.gte, areaToSquareMeters(1000, "SQ_FEET"));
  assert.equal(where.areaSquareMeters.lte, areaToSquareMeters(2000, "SQ_FEET"));
  assert.match(JSON.stringify(where.AND), /FURNISHED/);
  assert.match(JSON.stringify(where.AND), /bhk/);
  assert.match(JSON.stringify(where.AND), /bedrooms/);
  assert.match(JSON.stringify(where.AND), /washrooms/);
  assert.match(JSON.stringify(where.amenities), /Balcony/);
  assert.equal(
    (where.listing as { is: { publishedAt: { gte: Date } } }).is.publishedAt.gte
      .toISOString(),
    "2026-01-01T00:00:00.000Z"
  );
});

test("property search pagination handles empty results and page boundaries", () => {
  assert.deepEqual(buildPropertySearchPagination(1, 10, 0), {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  assert.deepEqual(buildPropertySearchPagination(2, 10, 25), {
    page: 2,
    limit: 10,
    total: 25,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: true,
  });
});

test("property repository returns paginated empty results with the requested ordering", async () => {
  const originalFindMany = prisma.property.findMany;
  const originalCount = prisma.property.count;
  const originalTransaction = prisma.$transaction;
  let findManyArgs: unknown;
  let countArgs: unknown;

  prisma.property.findMany = ((args: unknown) => {
    findManyArgs = args;
    return Promise.resolve([]);
  }) as typeof prisma.property.findMany;
  prisma.property.count = ((args: unknown) => {
    countArgs = args;
    return Promise.resolve(0);
  }) as typeof prisma.property.count;
  prisma.$transaction = ((operations: Promise<unknown>[]) =>
    Promise.all(operations)) as typeof prisma.$transaction;

  try {
    const result = await propertyRepository.search(
      propertySearchSchema.parse({
        location: "Ranipet",
        page: "2",
        limit: "5",
        sortBy: "price",
        sortOrder: "asc",
      })
    );
    const query = findManyArgs as {
      where: unknown;
      orderBy: unknown;
      skip: number;
      take: number;
    };

    assert.deepEqual(result.items, []);
    assert.deepEqual(result.pagination, buildPropertySearchPagination(2, 5, 0));
    assert.equal(query.skip, 5);
    assert.equal(query.take, 5);
    assert.deepEqual(query.orderBy, [
      { pricing: { amount: "asc" } },
      { createdAt: "desc" },
    ]);
    assert.deepEqual((countArgs as { where: unknown }).where, query.where);
  } finally {
    prisma.property.findMany = originalFindMany;
    prisma.property.count = originalCount;
    prisma.$transaction = originalTransaction;
  }
});

test("the search endpoint is registered on the public property router", () => {
  const route = publicPropertyRouter.stack.find(
    (layer) => layer.route?.path === "/search" && layer.route.methods.get
  );

  assert.ok(route);
  assert.equal(route.route?.stack.length, 1);
});
