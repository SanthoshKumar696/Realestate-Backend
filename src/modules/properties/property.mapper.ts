import { PropertyRecord } from "./property.repository";

type DetailRow = { propertyId: number } | null;

const withoutPropertyId = <T extends DetailRow>(row: T) => {
  if (!row) {
    return null;
  }
  const { propertyId: _propertyId, ...details } = row;
  return details;
};

const mapDetails = (property: PropertyRecord) => {
  if (property.apartmentDetails) {
    return {
      kind: "apartment",
      values: withoutPropertyId(property.apartmentDetails),
    };
  }
  if (property.houseDetails) {
    return { kind: "house", values: withoutPropertyId(property.houseDetails) };
  }
  if (property.landDetails) {
    return { kind: "land", values: withoutPropertyId(property.landDetails) };
  }
  if (property.agriculturalDetails) {
    return {
      kind: "agricultural",
      values: withoutPropertyId(property.agriculturalDetails),
    };
  }
  if (property.commercialDetails) {
    return {
      kind: "commercial",
      values: withoutPropertyId(property.commercialDetails),
    };
  }
  if (property.industrialDetails) {
    return {
      kind: "industrial",
      values: withoutPropertyId(property.industrialDetails),
    };
  }
  return null;
};

export const toPropertyResponse = (property: PropertyRecord) => ({
  id: property.id,
  slug: property.slug ?? property.title.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") + `-${property.id}`,
  title: property.title,
  description: property.description,
  category: {
    slug: property.category.slug,
    name: property.category.name,
  },
  propertyType: {
    slug: property.type.slug,
    name: property.type.name,
  },
  purpose: property.purpose,
  transactionType: property.purpose === "SALE" ? "BUY" : property.purpose,
  possessionStatus: property.possessionStatus,
  verificationStatus: property.verificationStatus,
  ownershipType: property.ownershipType,
  area: {
    value: property.areaValue,
    unit: property.areaUnit,
    squareMeters: property.areaSquareMeters,
  },
  availability: property.availability,
  lifecycle: property.lifecycle,
  pricing: property.pricing
    ? {
        amount: property.pricing.amount,
        currency: property.pricing.currency.trim(),
        negotiable: property.pricing.negotiable,
        rentPeriod: property.pricing.rentPeriod,
        deposit: property.pricing.deposit,
      }
    : null,
  location: property.location
    ? {
        address: property.location.address,
        country: property.location.country,
        state: property.location.state,
        district: property.location.district,
        city: property.location.city,
        locality: property.location.locality,
        pincode: property.location.pincode,
        latitude: property.location.latitude,
        longitude: property.location.longitude,
      }
    : null,
  details: mapDetails(property),
  amenities: property.amenities.map((link) => link.amenity.name),
  coverImage: property.media.find((media) => media.type === "IMAGE")?.url ??
    property.media.find((media) => media.sortOrder === 0)?.url ??
    null,
  media: property.media.map((media) => ({
    id: media.id,
    type: media.type,
    url: media.url,
    altText: media.altText,
    sortOrder: media.sortOrder,
    isPrimary: media.sortOrder === 0,
  })),
  seller: {
    name: property.owner.profile?.name ?? null,
  },
  listingStatus: property.listing?.status ?? null,
  publishedAt: property.listing?.publishedAt ?? null,
  createdAt: property.createdAt,
  updatedAt: property.updatedAt,
});

export const toCategoryResponse = (category: {
  id: number;
  slug: string;
  name: string;
  types: { id: number; slug: string; name: string }[];
}) => ({
  id: category.id,
  slug: category.slug,
  name: category.name,
  types: category.types.map((type) => ({
    id: type.id,
    slug: type.slug,
    name: type.name,
  })),
});
