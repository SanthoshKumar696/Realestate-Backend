import { ListingStatus, Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { LocationField, LocationSuggestionInput } from "./location.types";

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
};
