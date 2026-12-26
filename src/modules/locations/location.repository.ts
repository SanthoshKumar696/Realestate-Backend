import { ListingStatus, Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { LocationField, LocationSuggestionInput } from "./location.types";
import { LocationSearchInput } from "./location.types";

const locationSearchWhere = (
  input: LocationSuggestionInput
): Prisma.PropertyLocationWhereInput => {
  const textFilter = (exact?: string, query?: string) => ({
    equals: exact,
    contains: query,
    mode: "insensitive" as const,
  });

  return {
    country: textFilter(
      input.country,
      input.field === "country" ? input.query : undefined
    ),
    state: textFilter(
      input.state,
      input.field === "state" ? input.query : undefined
    ),
    district: textFilter(
      input.district,
      input.field === "district" ? input.query : undefined
    ),
    city: textFilter(input.city, input.field === "city" ? input.query : undefined),
    locality: textFilter(
      input.locality,
      input.field === "locality" ? input.query : undefined
    ),
    pincode: textFilter(
      undefined,
      input.field === "pincode" ? input.query : undefined
    ),
    property: {
      is: {
        lifecycle: "ACTIVE",
        availability: "AVAILABLE",
        owner: { is: { accountStatus: "ACTIVE" } },
        listing: { is: { status: ListingStatus.PUBLISHED } },
      },
    },
  } satisfies Prisma.PropertyLocationWhereInput;
};

const uniqueValues = (values: string[], limit: number): string[] => {
  const seen = new Set<string>();
  return values
    .filter((value) => {
      const key = value.trim().toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, limit);
};

const readUniqueValues = async (
  field: LocationField,
  where: Prisma.PropertyLocationWhereInput,
  limit: number
): Promise<string[]> => {
  switch (field) {
    case "country":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { country: true },
            distinct: ["country"],
            orderBy: { country: "asc" },
            take: limit,
          })
        ).map((row) => row.country),
        limit
      );
    case "state":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { state: true },
            distinct: ["state"],
            orderBy: { state: "asc" },
            take: limit,
          })
        ).map((row) => row.state),
        limit
      );
    case "district":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { district: true },
            distinct: ["district"],
            orderBy: { district: "asc" },
            take: limit,
          })
        ).map((row) => row.district),
        limit
      );
    case "city":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { city: true },
            distinct: ["city"],
            orderBy: { city: "asc" },
            take: limit,
          })
        ).map((row) => row.city),
        limit
      );
    case "locality":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { locality: true },
            distinct: ["locality"],
            orderBy: { locality: "asc" },
            take: limit,
          })
        )
          .map((row) => row.locality)
          .filter((locality): locality is string => locality !== null),
        limit
      );
    case "pincode":
      return uniqueValues(
        (
          await prisma.propertyLocation.findMany({
            where,
            select: { pincode: true },
            distinct: ["pincode"],
            orderBy: { pincode: "asc" },
            take: limit,
          })
        ).map((row) => row.pincode),
        limit
      );
  }
};

export const locationRepository = {
  suggest(input: LocationSuggestionInput) {
    return readUniqueValues(
      input.field,
      locationSearchWhere(input),
      input.limit
    );
  },

  async search(input: LocationSearchInput) {
    const q = input.q.trim();
    const rows = await prisma.propertyLocation.findMany({
      where: {
        OR: [
          { country: { contains: q, mode: "insensitive" } },
          { state: { contains: q, mode: "insensitive" } },
          { district: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { locality: { contains: q, mode: "insensitive" } },
          { pincode: { contains: q } },
        ],
        property: {
          is: {
            lifecycle: "ACTIVE",
            availability: "AVAILABLE",
            owner: { is: { accountStatus: "ACTIVE" } },
            listing: { is: { status: ListingStatus.PUBLISHED } },
          },
        },
      },
      select: {
        country: true,
        state: true,
        district: true,
        city: true,
        locality: true,
        pincode: true,
      },
      take: Math.max(input.limit * 5, 100),
    });

    const seen = new Set<string>();
    const suggestions = rows
      .map((row) => {
        const hierarchy = [
          row.country,
          row.state,
          row.district,
          row.city,
          row.locality,
          row.pincode,
        ].filter((value): value is string => Boolean(value));
        const id = hierarchy.join("|").toLowerCase();
        const values = [row.country, row.state, row.district, row.city, row.locality, row.pincode]
          .filter((value): value is string => Boolean(value));
        const exact = values.some((value) => value.toLowerCase() === q.toLowerCase());
        return {
          id,
          country: row.country,
          state: row.state,
          district: row.district,
          city: row.city,
          locality: row.locality,
          pincode: row.pincode,
          hierarchy,
          exact,
        };
      })
      .filter((row) => {
        if (seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
      })
      .sort((left, right) => Number(right.exact) - Number(left.exact))
      .slice(0, input.limit);

    return suggestions;
  },
};
