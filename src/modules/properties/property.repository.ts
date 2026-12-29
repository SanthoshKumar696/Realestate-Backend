import { ListingStatus, Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { HttpError } from "../../utils/http-error";
import { areaToSquareMeters } from "../../utils/area";
import { lockPropertyRow } from "./property-lock";
import {
  CreatePropertyInput,
  PropertySearchInput,
  UpdatePropertyInput,
} from "./property.validation";

export type PropertyDetailRecord =
  | {
      kind: "apartment";
      data: Prisma.ApartmentDetailsCreateWithoutPropertyInput;
    }
  | { kind: "house"; data: Prisma.HouseDetailsCreateWithoutPropertyInput }
  | { kind: "land"; data: Prisma.LandDetailsCreateWithoutPropertyInput }
  | {
      kind: "agricultural";
      data: Prisma.AgriculturalDetailsCreateWithoutPropertyInput;
    }
  | {
      kind: "commercial";
      data: Prisma.CommercialDetailsCreateWithoutPropertyInput;
    }
  | {
      kind: "industrial";
      data: Prisma.IndustrialDetailsCreateWithoutPropertyInput;
    };

const normalizeAmenitySlug = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s_]+/g, "-");

const normalizeCatalogSlug = (value: string): string =>
  value.trim().toLowerCase().replace(/[\s_]+/g, "-");

const haversineDistanceKm = (
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(latitude2 - latitude1);
  const longitudeDelta = toRadians(longitude2 - longitude1);
  const firstLatitude = toRadians(latitude1);
  const secondLatitude = toRadians(latitude2);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - Math.min(a, 1)));
};

const toPropertySlug = (title: string, idHint?: number): string =>
  `${title.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-") || "property"}${idHint ? `-${idHint}` : ""}`;

const amenityIdPattern = /^\d+$/;

const resolveAmenityIds = async (values: string[]): Promise<number[]> => {
  if (!values.length) {
    return [];
  }

  const ids = values
    .filter((value) => amenityIdPattern.test(value))
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0);
  const slugs = values.map(normalizeAmenitySlug);
  const amenities = await prisma.amenity.findMany({
    where: {
      isActive: true,
      OR: [
        ...(ids.length ? [{ id: { in: ids } }] : []),
        { slug: { in: slugs } },
        { name: { in: values, mode: "insensitive" } },
      ],
    },
    select: { id: true, slug: true, name: true },
  });
  const byId = new Map(amenities.map((amenity) => [amenity.id, amenity.id]));
  const bySlug = new Map(amenities.map((amenity) => [amenity.slug, amenity.id]));
  const byName = new Map(
    amenities.map((amenity) => [amenity.name.toLowerCase(), amenity.id])
  );
  const missing: string[] = [];
  const resolved = values.map((value) => {
    const numericId = /^\d+$/.test(value) ? Number(value) : undefined;
    const amenityId =
      (numericId === undefined ? undefined : byId.get(numericId)) ??
      bySlug.get(normalizeAmenitySlug(value)) ??
      byName.get(value.toLowerCase());
    if (!amenityId) {
      missing.push(value);
    }
    return amenityId;
  });

  if (missing.length) {
    throw new HttpError(
      400,
      `Unknown or inactive amenities: ${missing.join(", ")}`,
      missing
    );
  }
  return [...new Set(resolved.filter((id): id is number => id !== undefined))];
};

export const propertyInclude = {
  category: true,
  type: true,
  pricing: true,
  location: true,
  listing: true,
  apartmentDetails: true,
  houseDetails: true,
  landDetails: true,
  agriculturalDetails: true,
  commercialDetails: true,
  industrialDetails: true,
  amenities: { include: { amenity: true } },
  media: { orderBy: { sortOrder: "asc" as const } },
  owner: {
    select: {
      profile: { select: { name: true } },
    },
  },
};

export type PropertyRecord = Prisma.PropertyGetPayload<{
  include: typeof propertyInclude;
}>;

const createDetails = (
  detail: PropertyDetailRecord
): Pick<
  Prisma.PropertyCreateInput,
  | "apartmentDetails"
  | "houseDetails"
  | "landDetails"
  | "agriculturalDetails"
  | "commercialDetails"
  | "industrialDetails"
> => {
  switch (detail.kind) {
    case "apartment":
      return { apartmentDetails: { create: detail.data } };
    case "house":
      return { houseDetails: { create: detail.data } };
    case "land":
      return { landDetails: { create: detail.data } };
    case "agricultural":
      return { agriculturalDetails: { create: detail.data } };
    case "commercial":
      return { commercialDetails: { create: detail.data } };
    case "industrial":
      return { industrialDetails: { create: detail.data } };
  }
};

const normalizeMediaOrder = (
  items: CreatePropertyInput["media"]
): CreatePropertyInput["media"] => {
  const ordered = items
    .map((item, index) => ({
      item,
      index,
      requestedOrder: item.sortOrder ?? index,
    }))
    .sort(
      (left, right) =>
        left.requestedOrder - right.requestedOrder || left.index - right.index
    )
    .map(({ item }) => item);
  const firstImageIndex = ordered.findIndex((item) => item.type === "IMAGE");
  if (firstImageIndex > 0) {
    ordered.unshift(ordered.splice(firstImageIndex, 1)[0]);
  }
  return ordered.map((item, sortOrder) => ({ ...item, sortOrder }));
};

export const buildPropertySearchWhere = (
  input: PropertySearchInput
): Prisma.PropertyWhereInput => {
  const andFilters: Prisma.PropertyWhereInput[] = [
    ...(input.keyword
      ? [{
          OR: [
            { title: { contains: input.keyword, mode: "insensitive" as const } },
            { description: { contains: input.keyword, mode: "insensitive" as const } },
            { category: { is: { name: { contains: input.keyword, mode: "insensitive" as const } } } },
            { type: { is: { name: { contains: input.keyword, mode: "insensitive" as const } } } },
          ],
        }]
      : []),
    ...(input.location
      ? [
          {
            location: {
              is: {
                OR: [
                  { address: { contains: input.location, mode: "insensitive" as const } },
                  { country: { contains: input.location, mode: "insensitive" as const } },
                  { state: { contains: input.location, mode: "insensitive" as const } },
                  { district: { contains: input.location, mode: "insensitive" as const } },
                  { city: { contains: input.location, mode: "insensitive" as const } },
                  { locality: { contains: input.location, mode: "insensitive" as const } },
                  { pincode: { contains: input.location } },
                ],
              },
            },
          },
        ]
      : []),
    ...(input.categoryName
      ? [
          {
            category: {
              is: {
                OR: [
                  { slug: normalizeCatalogSlug(input.categoryName) },
                  {
                    name: {
                      equals: input.categoryName,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            },
          },
        ]
      : []),
    ...(input.categoryId ? [{ categoryId: input.categoryId }] : []),
    ...(input.category
      ? [{ category: { is: { slug: input.category } } }]
      : []),
    ...(input.typeName
      ? [
          {
            type: {
              is: {
                OR: [
                  { slug: normalizeCatalogSlug(input.typeName) },
                  {
                    name: {
                      equals: input.typeName,
                      mode: "insensitive" as const,
                    },
                  },
                ],
              },
            },
          },
        ]
      : []),
    ...(input.propertyTypeId ? [{ typeId: input.propertyTypeId }] : []),
    ...(input.type ? [{ type: { is: { slug: input.type } } }] : []),
    ...(input.bhk === undefined
      ? []
      : [
          {
            OR: [
              { apartmentDetails: { is: { bhk: input.bhk } } },
              { houseDetails: { is: { bhk: input.bhk } } },
            ],
          },
        ]),
    ...(input.roadWidth === undefined
      ? []
      : [{
          OR: [
            { landDetails: { is: { roadWidthMeters: { gte: input.roadWidth } } } },
            { industrialDetails: { is: { roadWidthMeters: { gte: input.roadWidth } } } },
          ],
        }]),
    ...(input.frontage === undefined
      ? []
      : [{ landDetails: { is: { frontageMeters: { gte: input.frontage } } } }]),
    ...(input.zoningType === undefined
      ? []
      : [{ landDetails: { is: { zoningType: { equals: input.zoningType, mode: "insensitive" as const } } } }]),
    ...(input.buildingType === undefined
      ? []
      : [{ commercialDetails: { is: { buildingType: { equals: input.buildingType, mode: "insensitive" as const } } } }]),
    ...(input.powerCapacity === undefined
      ? []
      : [{
          OR: [
            { commercialDetails: { is: { powerCapacityKw: { gte: input.powerCapacity } } } },
            { industrialDetails: { is: { powerCapacityKw: { gte: input.powerCapacity } } } },
          ],
        }]),
    ...(input.ceilingHeight === undefined
      ? []
      : [{ industrialDetails: { is: { ceilingHeightMeters: { gte: input.ceilingHeight } } } }]),
    ...(input.parkingSpaces === undefined
      ? []
      : [{
          OR: [
            { apartmentDetails: { is: { parkingSpaces: { gte: input.parkingSpaces } } } },
            { houseDetails: { is: { parkingSpaces: { gte: input.parkingSpaces } } } },
            { commercialDetails: { is: { parkingSpaces: { gte: input.parkingSpaces } } } },
          ],
        }]),
    ...(input.loadingFacilities === undefined
      ? []
      : [{ industrialDetails: { is: { loadingFacilities: input.loadingFacilities } } }]),
    ...(input.industrialUsage === undefined
      ? []
      : [{ industrialDetails: { is: { industrialUsage: { contains: input.industrialUsage, mode: "insensitive" as const } } } }]),
    ...(input.balconies === undefined
      ? []
      : [{ apartmentDetails: { is: { balconies: { gte: input.balconies } } } }]),
    ...(input.floorNumber === undefined
      ? []
      : [{
          OR: [
            { apartmentDetails: { is: { floorNumber: input.floorNumber } } },
            { commercialDetails: { is: { floorNumber: input.floorNumber } } },
          ],
        }]),
    ...(input.totalFloors === undefined
      ? []
      : [{
          OR: [
            { apartmentDetails: { is: { totalFloors: input.totalFloors } } },
            { houseDetails: { is: { totalFloors: input.totalFloors } } },
            { commercialDetails: { is: { totalFloors: input.totalFloors } } },
          ],
        }]),
    ...(input.bedrooms === undefined
      ? []
      : [
          {
            OR: [
              { apartmentDetails: { is: { bedrooms: input.bedrooms } } },
              { houseDetails: { is: { bedrooms: input.bedrooms } } },
            ],
          },
        ]),
    ...(input.minBedrooms === undefined
      ? []
      : [{
          OR: [
            { apartmentDetails: { is: { bedrooms: { gte: input.minBedrooms } } } },
            { houseDetails: { is: { bedrooms: { gte: input.minBedrooms } } } },
          ],
        }]),
    ...(input.maxBedrooms === undefined
      ? []
      : [{
          OR: [
            { apartmentDetails: { is: { bedrooms: { lte: input.maxBedrooms } } } },
            { houseDetails: { is: { bedrooms: { lte: input.maxBedrooms } } } },
          ],
        }]),
    ...(input.bathrooms === undefined
      ? []
      : [
          {
            OR: [
              { apartmentDetails: { is: { bathrooms: input.bathrooms } } },
              { houseDetails: { is: { bathrooms: input.bathrooms } } },
              { commercialDetails: { is: { washrooms: input.bathrooms } } },
            ],
          },
        ]),
    ...((input.propertyAge ?? input.maxPropertyAge) === undefined
      ? []
      : [
          {
            OR: [
              {
                apartmentDetails: {
                  is: { buildingAgeYears: { lte: (input.propertyAge ?? input.maxPropertyAge)! } },
                },
              },
              {
                houseDetails: {
                  is: { propertyAgeYears: { lte: (input.propertyAge ?? input.maxPropertyAge)! } },
                },
              },
            ],
          },
        ]),
    ...(input.facing === undefined
      ? []
      : [
          {
            OR: [
              {
                houseDetails: {
                  is: {
                    facing: { equals: input.facing, mode: "insensitive" as const },
                  },
                },
              },
              {
                landDetails: {
                  is: {
                    facing: { equals: input.facing, mode: "insensitive" as const },
                  },
                },
              },
            ],
          },
        ]),
    ...((input.landApprovalStatus ?? input.approvalStatus) === undefined
      ? []
      : [
          {
            landDetails: {
              is: {
                approvalStatus: {
                  equals: (input.landApprovalStatus ?? input.approvalStatus)!,
                  mode: "insensitive" as const,
                },
              },
            },
          },
        ]),
    ...([input.furnishingStatus, input.furnishing]
      .filter((value): value is NonNullable<typeof value> => value !== undefined)
      .map((furnishing) => ({
        OR: [
          { apartmentDetails: { is: { furnishing } } },
          { houseDetails: { is: { furnishing } } },
          { commercialDetails: { is: { furnishing } } },
        ],
      }))),
    ...(input.parking === undefined
      ? []
      : [
          input.parking
            ? {
                OR: [
                  { apartmentDetails: { is: { parkingSpaces: { gt: 0 } } } },
                  { houseDetails: { is: { parkingSpaces: { gt: 0 } } } },
                  { commercialDetails: { is: { parkingSpaces: { gt: 0 } } } },
                ],
              }
            : {
                NOT: {
                  OR: [
                    { apartmentDetails: { is: { parkingSpaces: { gt: 0 } } } },
                    { houseDetails: { is: { parkingSpaces: { gt: 0 } } } },
                    { commercialDetails: { is: { parkingSpaces: { gt: 0 } } } },
                  ],
                },
              },
        ]),
    ...input.amenities.map((amenity) => ({
      amenities: {
        some: {
          amenity: {
              is: amenityIdPattern.test(amenity)
                ? { id: Number(amenity) }
                : {
                    OR: [
                      { slug: normalizeAmenitySlug(amenity) },
                      { name: { equals: amenity, mode: "insensitive" as const } },
                    ],
                  },
          },
        },
      },
    })),
  ];

  return {
    lifecycle: "ACTIVE",
    availability: input.availability ?? "AVAILABLE",
    owner: { is: { accountStatus: "ACTIVE" } },
    purpose: input.transactionType ?? input.purpose,
    possessionStatus: input.possessionStatus,
    verificationStatus: input.verificationStatus,
    ownershipType: input.ownershipType,
    createdAt:
      input.postedWithin === undefined
        ? undefined
        : { gte: new Date(Date.now() - input.postedWithin * 24 * 60 * 60 * 1000) },
    listing: {
      is: {
        status: ListingStatus.PUBLISHED,
        publishedAt: {
          gte: input.listedAfter ? new Date(input.listedAfter) : undefined,
          lte: input.listedBefore ? new Date(input.listedBefore) : undefined,
        },
      },
    },
    location: {
      is: {
        country: input.country
          ? { contains: input.country, mode: "insensitive" }
          : undefined,
        state: input.state
          ? { contains: input.state, mode: "insensitive" }
          : undefined,
        district: input.district
          ? { contains: input.district, mode: "insensitive" }
          : undefined,
        city: input.city
          ? { contains: input.city, mode: "insensitive" }
          : undefined,
        locality: input.locality
          ? { contains: input.locality, mode: "insensitive" }
          : undefined,
        pincode: input.pincode,
        ...(input.latitude !== undefined &&
        input.longitude !== undefined &&
        input.radius !== undefined
          ? {
              latitude: {
                gte: input.latitude - input.radius / 111,
                lte: input.latitude + input.radius / 111,
              },
              longitude: {
                gte:
                  input.longitude -
                  input.radius /
                    (111 * Math.max(Math.cos((input.latitude * Math.PI) / 180), 0.1)),
                lte:
                  input.longitude +
                  input.radius /
                    (111 * Math.max(Math.cos((input.latitude * Math.PI) / 180), 0.1)),
              },
            }
          : {}),
      },
    },
    pricing: {
      is: {
        amount: {
          gte: input.minPrice,
          lte: input.maxPrice,
        },
        ...(input.pricePeriod ? { rentPeriod: input.pricePeriod } : {}),
      },
    },
    areaSquareMeters: {
      gte:
        input.minArea === undefined
          ? undefined
          : areaToSquareMeters(input.minArea, input.areaUnit),
      lte:
        input.maxArea === undefined
          ? undefined
          : areaToSquareMeters(input.maxArea, input.areaUnit),
    },
    amenities: input.amenities.length
      ? {
          some: {
            amenity: {
              is: {
                OR: [
                  ...input.amenities
                    .filter((amenity) => amenityIdPattern.test(amenity))
                    .map((id) => ({ id: Number(id) })),
                  { slug: { in: input.amenities.map(normalizeAmenitySlug) } },
                  { name: { in: input.amenities, mode: "insensitive" as const } },
                ],
              },
            },
          },
        }
      : undefined,
    AND: andFilters,
  };
};

export const buildPropertySearchOrderBy = (
  input: PropertySearchInput
): Prisma.PropertyOrderByWithRelationInput[] => {
  const sort = input.sortBy
    ? input.sortBy === "price"
      ? input.sortOrder === "asc"
        ? "PRICE_ASC"
        : "PRICE_DESC"
      : input.sortBy === "area"
        ? input.sortOrder === "asc"
          ? "AREA_ASC"
          : "AREA_DESC"
        : input.sortOrder === "asc"
          ? "OLDEST"
          : "LATEST"
    : input.sort;

  return sort === "OLDEST"
    ? [{ createdAt: "asc" }]
    : sort === "PRICE_ASC"
      ? [{ pricing: { amount: "asc" } }, { createdAt: "desc" }]
      : sort === "PRICE_DESC"
        ? [{ pricing: { amount: "desc" } }, { createdAt: "desc" }]
        : sort === "AREA_ASC"
          ? [{ areaSquareMeters: "asc" }, { createdAt: "desc" }]
          : sort === "AREA_DESC"
            ? [{ areaSquareMeters: "desc" }, { createdAt: "desc" }]
            : [{ createdAt: "desc" }];
};

export const buildPropertySearchPagination = (
  page: number,
  limit: number,
  total: number
) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
  hasNextPage: page * limit < total,
  hasPreviousPage: page > 1,
});

export const propertyRepository = {
  listCategories() {
    return prisma.propertyCategory.findMany({
      include: { types: { orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
    });
  },

  findType(categoryName: string, typeName: string) {
    const categorySlug = categoryName.trim().toLowerCase().replace(/[\s_]+/g, "-");
    const typeSlug = typeName.trim().toLowerCase().replace(/[\s_]+/g, "-");
    return prisma.propertyType.findFirst({
      where: {
        OR: [
          { slug: typeSlug },
          { name: { equals: typeName.trim(), mode: "insensitive" } },
        ],
        category: {
          is: {
            OR: [
              { slug: categorySlug },
              { name: { equals: categoryName.trim(), mode: "insensitive" } },
            ],
          },
        },
      },
      include: { category: true },
    });
  },

  async search(input: PropertySearchInput) {
    const where = buildPropertySearchWhere(input);
    const orderBy = buildPropertySearchOrderBy(input);

    const [items, total] = await prisma.$transaction([
      prisma.property.findMany({
        where,
        include: propertyInclude,
        orderBy,
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),
      prisma.property.count({ where }),
    ]);

    return {
      items,
      pagination: buildPropertySearchPagination(input.page, input.limit, total),
    };
  },

  async filterOptions(input: PropertySearchInput) {
    const where = buildPropertySearchWhere(input);
    const [categories, amenities, priceRange, areaRange, locations] =
      await Promise.all([
        prisma.propertyCategory.findMany({
          where: { properties: { some: where } },
          include: { types: { orderBy: { name: "asc" } } },
          orderBy: { name: "asc" },
        }),
        prisma.amenity.findMany({
          where: { isActive: true, propertyLinks: { some: { property: { is: where } } } },
          select: { id: true, name: true, slug: true },
          orderBy: { name: "asc" },
        }),
        prisma.propertyPricing.aggregate({
          where: { property: { is: where } },
          _min: { amount: true },
          _max: { amount: true },
        }),
        prisma.property.aggregate({
          where,
          _min: { areaSquareMeters: true },
          _max: { areaSquareMeters: true },
        }),
        prisma.propertyLocation.findMany({
          where: { property: { is: where } },
          select: { country: true, state: true, district: true, city: true, locality: true, pincode: true },
          take: 500,
        }),
      ]);

    const applicableCategoryFilters = {
      Residential: ["bedrooms", "bathrooms", "balconies", "furnishingStatus", "facing", "floorNumber", "totalFloors", "propertyAge"],
      Land: ["landApprovalStatus", "landType", "roadWidth", "frontage", "zoningType"],
      Commercial: ["buildingType", "parkingSpaces", "furnishingStatus", "powerCapacity"],
      Industrial: ["powerCapacity", "ceilingHeight", "parkingSpaces", "loadingFacilities", "industrialUsage"],
    };

    return {
      categories: categories.map((category) => ({
        id: category.id,
        slug: category.slug,
        name: category.name,
        types: category.types.map((type) => ({ id: type.id, slug: type.slug, name: type.name })),
      })),
      transactionTypes: ["BUY", "RENT", "LEASE"],
      amenities,
      priceRange: { min: priceRange._min.amount, max: priceRange._max.amount, currency: "INR" },
      areaRange: { min: areaRange._min.areaSquareMeters, max: areaRange._max.areaSquareMeters, unit: "SQ_METER" },
      applicableCategoryFilters,
      locations: locations
        .map((location) => ({
          country: location.country,
          state: location.state,
          district: location.district,
          city: location.city,
          locality: location.locality,
          pincode: location.pincode,
        }))
        .filter((location, index, all) =>
          all.findIndex((item) => JSON.stringify(item) === JSON.stringify(location)) === index
        )
        .slice(0, 500),
    };
  },

  async facets(input: PropertySearchInput) {
    const where = buildPropertySearchWhere(input);
    const rows = await prisma.property.findMany({
      where,
      select: {
        purpose: true,
        possessionStatus: true,
        category: { select: { id: true, name: true, slug: true } },
        type: { select: { id: true, name: true, slug: true } },
        location: { select: { country: true, state: true, district: true, city: true, locality: true, pincode: true } },
        apartmentDetails: { select: { furnishing: true } },
        houseDetails: { select: { furnishing: true } },
        commercialDetails: { select: { furnishing: true } },
        amenities: { select: { amenity: { select: { id: true, name: true, slug: true } } } },
        pricing: { select: { amount: true } },
        areaSquareMeters: true,
      },
    });

    const countBy = <T extends string>(values: T[]) =>
      values.reduce<Record<string, number>>((counts, value) => {
        counts[value] = (counts[value] ?? 0) + 1;
        return counts;
      }, {});

    const categories = countBy(rows.map((row) => row.category.name));
    const propertyTypes = countBy(rows.map((row) => row.type.name));
    const transactionTypes = countBy(rows.map((row) => row.purpose === "SALE" ? "BUY" : row.purpose));
    const possessions = countBy(rows.map((row) => row.possessionStatus));
    const furnishing = countBy(rows.flatMap((row) =>
      row.apartmentDetails?.furnishing ??
      row.houseDetails?.furnishing ??
      row.commercialDetails?.furnishing
        ? [((row.apartmentDetails?.furnishing ??
            row.houseDetails?.furnishing ??
            row.commercialDetails?.furnishing) as string)]
        : []
    ));
    const amenityCounts = countBy(rows.flatMap((row) => row.amenities.map((link) => link.amenity.name)));
    const locationCounts = countBy(rows.flatMap((row) =>
      row.location?.city ? [row.location.city] : []
    ));

    const amounts = rows.flatMap((row) => row.pricing ? [Number(row.pricing.amount)] : []);
    const priceBuckets = [
      { label: "Under 25 lakh", count: amounts.filter((amount) => amount < 2500000).length },
      { label: "25 lakh - 1 crore", count: amounts.filter((amount) => amount >= 2500000 && amount < 10000000).length },
      { label: "1 crore - 5 crore", count: amounts.filter((amount) => amount >= 10000000 && amount < 50000000).length },
      { label: "5 crore+", count: amounts.filter((amount) => amount >= 50000000).length },
    ];

    return {
      categories,
      propertyTypes,
      transactionTypes,
      locations: locationCounts,
      priceRanges: priceBuckets,
      amenities: amenityCounts,
      furnishing,
      possessionStatus: possessions,
    };
  },

  async suggestions(input: { q: string; limit: number }) {
    const q = input.q.trim();
    const [categories, types, locations, amenities] = await Promise.all([
      prisma.propertyCategory.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true, slug: true },
        take: input.limit,
      }),
      prisma.propertyType.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true, slug: true },
        take: input.limit,
      }),
      prisma.propertyLocation.findMany({
        where: {
          OR: [
            { city: { contains: q, mode: "insensitive" } },
            { locality: { contains: q, mode: "insensitive" } },
          ],
          property: { is: { lifecycle: "ACTIVE", listing: { is: { status: ListingStatus.PUBLISHED } } } },
        },
        select: { city: true, locality: true, pincode: true },
        take: input.limit * 5,
      }),
      prisma.amenity.findMany({
        where: { isActive: true, name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true, slug: true },
        take: input.limit,
      }),
    ]);

    const cities = [...new Set(locations.map((row) => row.city).filter(Boolean))].slice(0, input.limit);
    const localities = [...new Set(locations.map((row) => row.locality).filter((value): value is string => Boolean(value)))].slice(0, input.limit);
    return {
      categories,
      propertyTypes: types,
      cities,
      localities,
      amenities,
      popularSearches: categories.slice(0, 3).map((item) => item.name),
    };
  },

  async nearby(input: {
    latitude: number;
    longitude: number;
    radius: number;
    transactionType?: "SALE" | "RENT" | "LEASE";
    purpose?: "SALE" | "RENT" | "LEASE";
    categoryName?: string;
    categoryId?: number;
    page: number;
    limit: number;
  }) {
    const latDegree = input.radius / 111;
    const lonDegree = input.radius / (111 * Math.max(Math.cos(input.latitude * Math.PI / 180), 0.1));
    const where: Prisma.PropertyWhereInput = {
      lifecycle: "ACTIVE",
      availability: "AVAILABLE",
      owner: { is: { accountStatus: "ACTIVE" } },
      listing: { is: { status: ListingStatus.PUBLISHED } },
      purpose: input.transactionType ?? input.purpose,
      categoryId: input.categoryId,
      category: input.categoryName
        ? { is: {
            OR: [
              { slug: normalizeCatalogSlug(input.categoryName) },
              { name: { equals: input.categoryName, mode: "insensitive" } },
            ],
          } }
        : undefined,
      location: {
        is: {
          latitude: { gte: input.latitude - latDegree, lte: input.latitude + latDegree },
          longitude: { gte: input.longitude - lonDegree, lte: input.longitude + lonDegree },
        },
      },
    };
    const candidates = await prisma.property.findMany({
      where,
      include: propertyInclude,
    });
    const withDistance = candidates
      .flatMap((property) => {
        const lat = property.location?.latitude;
        const lon = property.location?.longitude;
        if (lat === null || lat === undefined || lon === null || lon === undefined) return [];
        const distance = haversineDistanceKm(
          input.latitude,
          input.longitude,
          Number(lat),
          Number(lon)
        );
        return distance <= input.radius ? [{ property, distance }] : [];
      })
      .sort((left, right) => left.distance - right.distance);
    const total = withDistance.length;
    const items = withDistance
      .slice((input.page - 1) * input.limit, input.page * input.limit)
      .map(({ property }) => property);
    return {
      items,
      pagination: buildPropertySearchPagination(input.page, input.limit, total),
    };
  },

  findPublicById(id: number) {
    return prisma.property.findFirst({
      where: {
        id,
        lifecycle: "ACTIVE",
        availability: "AVAILABLE",
        owner: { is: { accountStatus: "ACTIVE" } },
        listing: { is: { status: ListingStatus.PUBLISHED } },
      },
      include: propertyInclude,
    });
  },

  async create(
    ownerId: number,
    categoryId: number,
    typeId: number,
    input: CreatePropertyInput,
    detail: PropertyDetailRecord
  ) {
    const amenityIds = await resolveAmenityIds(input.amenities);
    const listingStatus = input.publish
      ? ListingStatus.PUBLISHED
      : ListingStatus.DRAFT;
    return prisma.property.create({
      data: {
        owner: { connect: { id: ownerId } },
        category: { connect: { id: categoryId } },
        type: { connect: { id: typeId } },
        slug: input.slug ?? toPropertySlug(input.title),
        title: input.title,
        description: input.description,
        purpose: input.purpose,
        availability: input.availability,
        possessionStatus: input.possessionStatus,
        verificationStatus: input.verificationStatus,
        ownershipType: input.ownershipType,
        areaValue: input.areaValue,
        areaUnit: input.areaUnit,
        areaSquareMeters: areaToSquareMeters(input.areaValue, input.areaUnit),
        pricing: {
          create: {
            amount: input.price,
            currency: input.currency,
            negotiable: input.priceNegotiable,
            rentPeriod: input.rentPeriod,
            deposit: input.deposit,
          },
        },
        location: { create: input.location },
        listing: {
          create: {
            status: listingStatus,
            publishedAt: input.publish ? new Date() : undefined,
            history: { create: { to: listingStatus } },
          },
        },
        amenities: {
          create: amenityIds.map((amenityId) => ({
            amenity: { connect: { id: amenityId } },
          })),
        },
        media: {
          create: normalizeMediaOrder(input.media).map((item) => ({
            type: item.type,
            url: item.url,
            altText: item.altText,
            sortOrder: item.sortOrder,
          })),
        },
        ...createDetails(detail),
      },
      include: propertyInclude,
    });
  },

  listOwned(ownerId: number, includeArchived: boolean) {
    return prisma.property.findMany({
      where: {
        ownerId,
        lifecycle: includeArchived ? undefined : "ACTIVE",
      },
      include: propertyInclude,
      orderBy: { updatedAt: "desc" },
    });
  },

  findOwned(ownerId: number, id: number) {
    return prisma.property.findFirst({
      where: { id, ownerId },
      include: propertyInclude,
    });
  },

  async update(
    ownerId: number,
    id: number,
    input: UpdatePropertyInput,
    detail?: PropertyDetailRecord
  ) {
    const property = await prisma.property.findFirst({
      where: { id, ownerId, lifecycle: "ACTIVE" },
    });
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
    const amenityIds =
      input.amenities === undefined
        ? undefined
        : await resolveAmenityIds(input.amenities);

    await prisma.$transaction(async (transaction) => {
      if (input.media) {
        await lockPropertyRow(transaction, id);
      }
      await transaction.property.update({
        where: { id },
        data: {
          slug: input.slug,
          title: input.title,
          description: input.description,
          purpose: input.purpose,
          availability: input.availability,
          possessionStatus: input.possessionStatus,
          verificationStatus: input.verificationStatus,
          ownershipType: input.ownershipType,
          areaValue: input.areaValue,
          areaUnit: input.areaUnit,
          areaSquareMeters:
            input.areaValue !== undefined && input.areaUnit !== undefined
              ? areaToSquareMeters(input.areaValue, input.areaUnit)
              : undefined,
          pricing:
            input.price !== undefined ||
            input.priceNegotiable !== undefined ||
            input.rentPeriod !== undefined ||
            input.deposit !== undefined ||
            input.purpose === "SALE"
              ? {
                  update: {
                    amount: input.price,
                    currency: input.currency,
                    negotiable: input.priceNegotiable,
                    rentPeriod:
                      input.purpose === "SALE" ? null : input.rentPeriod,
                    deposit: input.deposit,
                  },
                }
              : undefined,
          location: input.location ? { update: input.location } : undefined,
        },
      });

      if (input.amenities) {
        await transaction.propertyAmenity.deleteMany({ where: { propertyId: id } });
        if (amenityIds?.length) {
          await transaction.propertyAmenity.createMany({
            data: amenityIds.map((amenityId) => ({
              propertyId: id,
              amenityId,
            })),
          });
        }
      }

      if (input.media !== undefined) {
        const existingMedia = await transaction.propertyMedia.findMany({
          where: { propertyId: id },
          select: { id: true, url: true },
        });
        const unmatchedMedia = [...existingMedia];
        const retainedIds: number[] = [];
        for (const [sortOrder, item] of normalizeMediaOrder(input.media).entries()) {
          const existingIndex = unmatchedMedia.findIndex(
            (media) => media.url === item.url
          );
          if (existingIndex >= 0) {
            const [existing] = unmatchedMedia.splice(existingIndex, 1);
            retainedIds.push(existing.id);
            await transaction.propertyMedia.update({
              where: { id: existing.id },
              data: {
                type: item.type,
                altText: item.altText,
                sortOrder,
              },
            });
          } else {
            await transaction.propertyMedia.create({
              data: {
                propertyId: id,
                type: item.type,
                url: item.url,
                altText: item.altText,
                sortOrder,
              },
            });
          }
        }
        await transaction.propertyMedia.deleteMany({
          where: {
            propertyId: id,
            ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}),
          },
        });
      }

      if (detail) {
        switch (detail.kind) {
          case "apartment":
            await transaction.apartmentDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
          case "house":
            await transaction.houseDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
          case "land":
            await transaction.landDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
          case "agricultural":
            await transaction.agriculturalDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
          case "commercial":
            await transaction.commercialDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
          case "industrial":
            await transaction.industrialDetails.upsert({
              where: { propertyId: id },
              create: { propertyId: id, ...detail.data },
              update: detail.data,
            });
            break;
        }
      }
    });
    const updatedProperty = await this.findOwned(ownerId, id);
    if (!updatedProperty) {
      throw new HttpError(500, "Updated property could not be retrieved");
    }
    return updatedProperty;
  },

  async updateListingStatus(ownerId: number, id: number, status: ListingStatus) {
    const listing = await prisma.propertyListing.findFirst({
      where: { propertyId: id, property: { is: { ownerId, lifecycle: "ACTIVE" } } },
    });
    if (!listing) {
      throw new HttpError(404, "Property not found");
    }
    if (listing.status === status) {
      const property = await this.findOwned(ownerId, id);
      if (!property) {
        throw new HttpError(500, "Updated property could not be retrieved");
      }
      return property;
    }

    await prisma.$transaction([
      prisma.propertyListing.update({
        where: { id: listing.id },
        data: {
          status,
          publishedAt:
            status === ListingStatus.PUBLISHED
              ? listing.publishedAt ?? new Date()
              : listing.publishedAt,
        },
      }),
      prisma.listingStatusHistory.create({
        data: { listingId: listing.id, from: listing.status, to: status },
      }),
    ]);
    const updatedProperty = await this.findOwned(ownerId, id);
    if (!updatedProperty) {
      throw new HttpError(500, "Updated property could not be retrieved");
    }
    return updatedProperty;
  },

  async archive(ownerId: number, id: number) {
    const archived = await prisma.property.updateMany({
      where: { id, ownerId, lifecycle: "ACTIVE" },
      data: { lifecycle: "ARCHIVED" },
    });
    if (archived.count === 0) {
      throw new HttpError(404, "Property not found");
    }
  },
};
