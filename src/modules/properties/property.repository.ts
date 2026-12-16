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
      phone: true,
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
    ...(input.maxPropertyAge === undefined
      ? []
      : [
          {
            OR: [
              {
                apartmentDetails: {
                  is: { buildingAgeYears: { lte: input.maxPropertyAge } },
                },
              },
              {
                houseDetails: {
                  is: { propertyAgeYears: { lte: input.maxPropertyAge } },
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
    ...(input.approvalStatus === undefined
      ? []
      : [
          {
            landDetails: {
              is: {
                approvalStatus: {
                  equals: input.approvalStatus,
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
  ];

  return {
    lifecycle: "ACTIVE",
    availability: input.availability ?? "AVAILABLE",
    owner: { is: { accountStatus: "ACTIVE" } },
    purpose: input.purpose,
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
      },
    },
    pricing: {
      is: {
        amount: {
          gte: input.minPrice,
          lte: input.maxPrice,
        },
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
                  {
                    name: {
                      in: input.amenities,
                      mode: "insensitive",
                    },
                  },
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
        title: input.title,
        description: input.description,
        purpose: input.purpose,
        availability: input.availability,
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
          title: input.title,
          description: input.description,
          purpose: input.purpose,
          availability: input.availability,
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

      if (input.media) {
        await transaction.propertyMedia.deleteMany({ where: { propertyId: id } });
        if (input.media.length) {
          await transaction.propertyMedia.createMany({
            data: normalizeMediaOrder(input.media).map((item) => ({
              propertyId: id,
              type: item.type,
              url: item.url,
              altText: item.altText,
              sortOrder: item.sortOrder,
            })),
          });
        }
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
