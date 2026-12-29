import { ListingStatus, Prisma } from "@prisma/client";
import path from "node:path";
import { localImageUploadStorage } from "../../services/local-image-upload-storage.service";
import { localMediaStorage } from "../../services/local-media-storage.service";
import { uploadService } from "../uploads/upload.service";
import { HttpError } from "../../utils/http-error";
import { MAX_PROPERTY_MEDIA_ITEMS } from "../media/media.constants";
import {
  PropertyRecord,
  PropertyDetailRecord,
  propertyRepository,
} from "./property.repository";
import {
  CreatePropertyInput,
  PropertyDetailsInput,
  PropertySearchInput,
  UpdatePropertyInput,
} from "./property.validation";

type DetailKind = "apartment" | "house" | "land" | "agricultural" | "commercial" | "industrial";
const detailsFor = (category: string, type: string): DetailKind | undefined => {
  if (category === "residential") {
    return type === "apartment" || type === "flat" ? "apartment" : "house";
  }
  if (category === "land") {
    return type === "agricultural-land" || type === "farm-land"
      ? "agricultural"
      : "land";
  }
  if (category === "commercial") return "commercial";
  if (category === "industrial") return "industrial";
  return undefined;
};

const detailFields: Record<DetailKind, readonly (keyof PropertyDetailsInput)[]> = {
  apartment: [
    "bhk", "bedrooms", "bathrooms", "balconies", "floorNumber", "totalFloors",
    "carpetAreaSquareMeters", "builtUpAreaSquareMeters", "superBuiltUpAreaSquareMeters",
    "furnishing", "parkingSpaces", "buildingAgeYears", "maintenanceCharges",
    "apartmentName", "lift", "facing",
  ],
  house: [
    "bhk", "bedrooms", "bathrooms", "totalFloors", "plotAreaSquareMeters",
    "builtUpAreaSquareMeters", "parkingSpaces", "furnishing", "constructionYear",
    "propertyAgeYears", "waterSource", "facing", "boundaryWall",
  ],
  land: [
    "plotDimensions", "plotWidthMeters", "plotLengthMeters", "surveyNumber",
    "subdivisionNumber", "layoutName", "roadWidthMeters", "frontageMeters",
    "zoningType", "facing", "cornerPlot", "boundaryWall", "approvalStatus",
    "waterAvailable", "electricityAvailable",
  ],
  agricultural: [
    "surveyNumber", "soilType", "irrigation", "waterSource", "borewell",
    "electricityAvailable", "cropInformation", "roadAccess", "landClassification",
  ],
  commercial: [
    "commercialType", "buildingType", "carpetAreaSquareMeters", "builtUpAreaSquareMeters",
    "floorNumber", "totalFloors", "parkingSpaces", "furnishing", "washrooms",
    "powerCapacityKw", "suitableBusinessType",
  ],
  industrial: [
    "landAreaSquareMeters", "builtUpAreaSquareMeters", "powerCapacityKw",
    "truckAccess", "loadingFacilities", "ceilingHeightMeters", "roadWidthMeters",
    "waterSupply", "industrialUsage",
  ],
};

const validateDetails = (kind: DetailKind, details: PropertyDetailsInput): void => {
  const allowedFields = new Set<string>(detailFields[kind]);
  const unexpected = Object.keys(details).filter(
    (field) => !allowedFields.has(field)
  );
  if (unexpected.length) {
    throw new HttpError(
      400,
      `Fields not valid for this property type: ${unexpected.join(", ")}`
    );
  }
};

const toDetailRecord = (
  kind: DetailKind,
  details: PropertyDetailsInput
): PropertyDetailRecord => {
  validateDetails(kind, details);

  switch (kind) {
    case "apartment": {
      const data: Prisma.ApartmentDetailsCreateWithoutPropertyInput = {
        bhk: details.bhk,
        bedrooms: details.bedrooms,
        bathrooms: details.bathrooms,
        balconies: details.balconies,
        floorNumber: details.floorNumber,
        totalFloors: details.totalFloors,
        carpetAreaSquareMeters: details.carpetAreaSquareMeters,
        builtUpAreaSquareMeters: details.builtUpAreaSquareMeters,
        superBuiltUpAreaSquareMeters: details.superBuiltUpAreaSquareMeters,
        furnishing: details.furnishing,
        parkingSpaces: details.parkingSpaces,
        buildingAgeYears: details.buildingAgeYears,
        maintenanceCharges: details.maintenanceCharges,
        apartmentName: details.apartmentName,
        lift: details.lift,
        facing: details.facing,
      };
      return { kind, data };
    }
    case "house": {
      const data: Prisma.HouseDetailsCreateWithoutPropertyInput = {
        bhk: details.bhk,
        bedrooms: details.bedrooms,
        bathrooms: details.bathrooms,
        totalFloors: details.totalFloors,
        plotAreaSquareMeters: details.plotAreaSquareMeters,
        builtUpAreaSquareMeters: details.builtUpAreaSquareMeters,
        parkingSpaces: details.parkingSpaces,
        furnishing: details.furnishing,
        constructionYear: details.constructionYear,
        propertyAgeYears: details.propertyAgeYears,
        waterSource: details.waterSource,
        facing: details.facing,
        boundaryWall: details.boundaryWall,
      };
      return { kind, data };
    }
    case "land": {
      const data: Prisma.LandDetailsCreateWithoutPropertyInput = {
        plotDimensions: details.plotDimensions,
        plotWidthMeters: details.plotWidthMeters,
        plotLengthMeters: details.plotLengthMeters,
        frontageMeters: details.frontageMeters,
        surveyNumber: details.surveyNumber,
        subdivisionNumber: details.subdivisionNumber,
        layoutName: details.layoutName,
        roadWidthMeters: details.roadWidthMeters,
        zoningType: details.zoningType,
        facing: details.facing,
        cornerPlot: details.cornerPlot,
        boundaryWall: details.boundaryWall,
        approvalStatus: details.approvalStatus,
        waterAvailable: details.waterAvailable,
        electricityAvailable: details.electricityAvailable,
      };
      return { kind, data };
    }
    case "agricultural": {
      const data: Prisma.AgriculturalDetailsCreateWithoutPropertyInput = {
        surveyNumber: details.surveyNumber,
        soilType: details.soilType,
        irrigation: details.irrigation,
        waterSource: details.waterSource,
        borewell: details.borewell,
        electricityAvailable: details.electricityAvailable,
        cropInformation: details.cropInformation,
        roadAccess: details.roadAccess,
        landClassification: details.landClassification,
      };
      return { kind, data };
    }
    case "commercial": {
      const data: Prisma.CommercialDetailsCreateWithoutPropertyInput = {
        commercialType: details.commercialType,
        buildingType: details.buildingType,
        carpetAreaSquareMeters: details.carpetAreaSquareMeters,
        builtUpAreaSquareMeters: details.builtUpAreaSquareMeters,
        floorNumber: details.floorNumber,
        totalFloors: details.totalFloors,
        parkingSpaces: details.parkingSpaces,
        furnishing: details.furnishing,
        washrooms: details.washrooms,
        powerCapacityKw: details.powerCapacityKw,
        suitableBusinessType: details.suitableBusinessType,
      };
      return { kind, data };
    }
    case "industrial": {
      const data: Prisma.IndustrialDetailsCreateWithoutPropertyInput = {
        landAreaSquareMeters: details.landAreaSquareMeters,
        builtUpAreaSquareMeters: details.builtUpAreaSquareMeters,
        powerCapacityKw: details.powerCapacityKw,
        truckAccess: details.truckAccess,
        loadingFacilities: details.loadingFacilities,
        ceilingHeightMeters: details.ceilingHeightMeters,
        roadWidthMeters: details.roadWidthMeters,
        waterSupply: details.waterSupply,
        industrialUsage: details.industrialUsage,
      };
      return { kind, data };
    }
  }
};

const resolveType = async (categoryName: string, typeName: string) => {
  const type = await propertyRepository.findType(categoryName, typeName);
  if (!type) {
    throw new HttpError(400, "Unknown categoryName or typeName");
  }
  return type;
};

const mergeMedia = (
  ...groups: CreatePropertyInput["media"][]
): CreatePropertyInput["media"] => {
  const unique = new Map<string, CreatePropertyInput["media"][number]>();
  for (const item of groups.flat()) {
    if (!unique.has(item.url)) unique.set(item.url, item);
  }
  return [...unique.values()];
};

const removeUploadedImages = async (
  images: { url: string }[],
  cause: unknown
): Promise<void> => {
  const cleanupErrors: unknown[] = [];
  for (const image of images) {
    try {
      const storageKey = path.basename(new URL(image.url).pathname);
      await localImageUploadStorage.remove(storageKey);
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (cleanupErrors.length) {
    throw new AggregateError(
      [cause, ...cleanupErrors],
      "Property save failed and uploaded images could not all be removed",
      { cause }
    );
  }
};

export const propertyService = {
  listCategories() {
    return propertyRepository.listCategories();
  },

  search(input: PropertySearchInput) {
    return propertyRepository.search(input);
  },

  filterOptions(input: PropertySearchInput) {
    return propertyRepository.filterOptions(input);
  },

  facets(input: PropertySearchInput) {
    return propertyRepository.facets(input);
  },

  suggestions(input: { q: string; limit: number }) {
    return propertyRepository.suggestions(input);
  },

  nearby(input: Parameters<typeof propertyRepository.nearby>[0]) {
    return propertyRepository.nearby(input);
  },

  async getPublic(id: number) {
    const property = await propertyRepository.findPublicById(id);
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
    return property;
  },

  async create(
    ownerId: number,
    input: CreatePropertyInput,
    files: Express.Multer.File[] = []
  ) {
    const propertyType = await resolveType(input.categoryName, input.typeName);
    const kind = detailsFor(propertyType.category.slug, propertyType.slug);
    if (!kind) {
      if (Object.keys(input.details).length) {
        throw new HttpError(400, "Property-specific details are not defined for this category");
      }
      throw new HttpError(400, "Property type is not supported");
    }
    if (input.media.length + files.length > MAX_PROPERTY_MEDIA_ITEMS) {
      throw new HttpError(
        400,
        `A property can have no more than ${MAX_PROPERTY_MEDIA_ITEMS} media items`
      );
    }
    const uploadedImages = files.length
      ? await uploadService.upload(files)
      : [];
    try {
      return await propertyRepository.create(
        ownerId,
        propertyType.categoryId,
        propertyType.id,
        { ...input, media: mergeMedia(input.media, uploadedImages) },
        toDetailRecord(kind, input.details)
      );
    } catch (error) {
      await removeUploadedImages(uploadedImages, error);
      throw error;
    }
  },

  listOwned(ownerId: number, includeArchived: boolean) {
    return propertyRepository.listOwned(ownerId, includeArchived);
  },

  async getOwned(ownerId: number, id: number) {
    const property = await propertyRepository.findOwned(ownerId, id);
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
    return property;
  },

  async update(
    ownerId: number,
    id: number,
    input: UpdatePropertyInput,
    files: Express.Multer.File[] = []
  ) {
    const property = await propertyRepository.findOwned(ownerId, id);
    if (!property || property.lifecycle === "ARCHIVED") {
      throw new HttpError(404, "Property not found");
    }
    let detail: PropertyDetailRecord | undefined;
    if (input.details) {
      const kind = detailsFor(property.category.slug, property.type.slug);
      if (!kind) {
        throw new HttpError(400, "Property-specific details are not defined for this category");
      }
      detail = toDetailRecord(kind, input.details);
    }
    const existingMedia = property.media.map((media) => ({
      type: media.type,
      url: media.url,
      altText: media.altText ?? undefined,
      sortOrder: media.sortOrder,
    }));
    const mediaToRetain = input.media ?? (files.length ? existingMedia : []);
    if (mediaToRetain.length + files.length > MAX_PROPERTY_MEDIA_ITEMS) {
      throw new HttpError(
        400,
        `A property can have no more than ${MAX_PROPERTY_MEDIA_ITEMS} media items`
      );
    }
    const uploadedImages = files.length
      ? await uploadService.upload(files)
      : [];
    const desiredMedia =
      input.media !== undefined || files.length
        ? mergeMedia(mediaToRetain, uploadedImages)
        : undefined;
    const repositoryInput =
      desiredMedia === undefined ? input : { ...input, media: desiredMedia };
    const updatedMedia = input.media;
    const mediaAfterUpdate = desiredMedia ?? updatedMedia;
    const storedKeysToRemove =
      mediaAfterUpdate === undefined
        ? []
        : property.media.flatMap((media) =>
            media.storageKey &&
            !mediaAfterUpdate.some((updatedItem) => updatedItem.url === media.url)
              ? [media.storageKey]
              : []
          );
    let updatedProperty: PropertyRecord;
    try {
      updatedProperty = await propertyRepository.update(
        ownerId,
        id,
        repositoryInput,
        detail
      );
    } catch (error) {
      await removeUploadedImages(uploadedImages, error);
      throw error;
    }
    await Promise.all(
      storedKeysToRemove.map((storageKey) => localMediaStorage.remove(storageKey))
    );
    return updatedProperty;
  },

  async changeListingStatus(ownerId: number, id: number, status: ListingStatus) {
    const property = await propertyRepository.findOwned(ownerId, id);
    if (!property || property.lifecycle === "ARCHIVED" || !property.listing) {
      throw new HttpError(404, "Property not found");
    }

    const transitions: Record<ListingStatus, ListingStatus[]> = {
      DRAFT: [ListingStatus.PUBLISHED],
      PUBLISHED: [
        ListingStatus.PAUSED,
        ListingStatus.SOLD,
        ListingStatus.RENTED,
        ListingStatus.LEASED,
      ],
      PAUSED: [
        ListingStatus.PUBLISHED,
        ListingStatus.SOLD,
        ListingStatus.RENTED,
        ListingStatus.LEASED,
      ],
      SOLD: [],
      RENTED: [],
      LEASED: [],
    };
    if (!transitions[property.listing.status].includes(status)) {
      throw new HttpError(
        409,
        `Cannot change listing status from ${property.listing.status} to ${status}`
      );
    }
    if (
      (status === ListingStatus.SOLD && property.purpose !== "SALE") ||
      (status === ListingStatus.RENTED && property.purpose !== "RENT") ||
      (status === ListingStatus.LEASED && property.purpose !== "LEASE")
    ) {
      throw new HttpError(409, `Listing purpose does not allow status ${status}`);
    }
    return propertyRepository.updateListingStatus(ownerId, id, status);
  },

  archive(ownerId: number, id: number) {
    return propertyRepository.archive(ownerId, id);
  },
};
