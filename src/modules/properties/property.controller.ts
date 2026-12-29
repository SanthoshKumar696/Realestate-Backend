import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../../utils/http-error";
import { parse } from "../../utils/parse";
import { localImageUploadStorage } from "../../services/local-image-upload-storage.service";
import {
  toCategoryResponse,
  toPropertyResponse,
} from "./property.mapper";
import { propertyService } from "./property.service";
import {
  createPropertySchema,
  nearbyPropertySchema,
  propertySearchSchema,
  searchSuggestionsSchema,
  updateListingStatusSchema,
  updatePropertySchema,
} from "./property.validation";

const idSchema = z.coerce.number().int().positive();

const multipartJsonFields = ["location", "details", "amenities", "media"] as const;
const multipartNumberFields = ["areaValue", "price", "deposit"] as const;
const multipartBooleanFields = ["priceNegotiable", "publish"] as const;
const optionalMultipartFields = [
  "slug",
  "availability",
  "possessionStatus",
  "verificationStatus",
  "ownershipType",
  "currency",
  "rentPeriod",
] as const;
const detailNumberFields = [
  "bhk",
  "bedrooms",
  "bathrooms",
  "balconies",
  "floorNumber",
  "totalFloors",
  "carpetAreaSquareMeters",
  "builtUpAreaSquareMeters",
  "superBuiltUpAreaSquareMeters",
  "parkingSpaces",
  "buildingAgeYears",
  "maintenanceCharges",
  "plotAreaSquareMeters",
  "constructionYear",
  "propertyAgeYears",
  "plotWidthMeters",
  "plotLengthMeters",
  "frontageMeters",
  "roadWidthMeters",
  "washrooms",
  "powerCapacityKw",
  "landAreaSquareMeters",
  "ceilingHeightMeters",
] as const;
const detailBooleanFields = [
  "lift",
  "boundaryWall",
  "cornerPlot",
  "waterAvailable",
  "electricityAvailable",
  "borewell",
  "truckAccess",
  "loadingFacilities",
  "waterSupply",
] as const;
const detailEnumFields = ["furnishing"] as const;

const normalizeMultipartNumber = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : Number(trimmed);
};

const normalizeMultipartBoolean = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim().toLowerCase();
  if (trimmed === "") return undefined;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  return value;
};

const normalizeMultipartDetails = (value: unknown): unknown => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return value;
  }

  const details = { ...(value as Record<string, unknown>) };
  for (const field of detailNumberFields) {
    if (Object.hasOwn(details, field)) {
      const normalized = normalizeMultipartNumber(details[field]);
      if (normalized === undefined) delete details[field];
      else details[field] = normalized;
    }
  }
  for (const field of detailBooleanFields) {
    if (Object.hasOwn(details, field)) {
      const normalized = normalizeMultipartBoolean(details[field]);
      if (normalized === undefined) delete details[field];
      else details[field] = normalized;
    }
  }
  for (const field of detailEnumFields) {
    if (
      typeof details[field] === "string" &&
      details[field].trim() === ""
    ) {
      delete details[field];
    }
  }
  return details;
};

export const parseMultipartPropertyBody = (body: unknown): unknown => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return body;
  }

  const normalized: Record<string, unknown> = { ...body };
  for (const field of multipartJsonFields) {
    if (typeof normalized[field] !== "string") continue;
    const raw = normalized[field] as string;
    if (raw.trim() === "") {
      if (field === "details") normalized[field] = {};
      if (field === "amenities") normalized[field] = [];
      if (field === "media") delete normalized[field];
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      normalized[field] =
        field === "amenities" &&
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        Object.keys(parsed).length === 0
          ? []
          : parsed;
    } catch (error) {
      throw new HttpError(400, `${field} must contain valid JSON`, [], {
        cause: error,
      });
    }
  }

  if (normalized.details !== undefined) {
    normalized.details = normalizeMultipartDetails(normalized.details);
  }
  if (
    typeof normalized.location === "object" &&
    normalized.location !== null &&
    !Array.isArray(normalized.location)
  ) {
    const location = { ...(normalized.location as Record<string, unknown>) };
    for (const field of ["latitude", "longitude"] as const) {
      if (Object.hasOwn(location, field)) {
        const coordinate = normalizeMultipartNumber(location[field]);
        if (coordinate === undefined) delete location[field];
        else location[field] = coordinate;
      }
    }
    normalized.location = location;
  }

  for (const field of multipartNumberFields) {
    if (Object.hasOwn(normalized, field)) {
      const value = normalizeMultipartNumber(normalized[field]);
      if (value === undefined) delete normalized[field];
      else normalized[field] = value;
    }
  }
  for (const field of multipartBooleanFields) {
    if (Object.hasOwn(normalized, field)) {
      const value = normalizeMultipartBoolean(normalized[field]);
      if (value === undefined) delete normalized[field];
      else normalized[field] = value;
    }
  }
  for (const field of optionalMultipartFields) {
    if (typeof normalized[field] === "string" && normalized[field].trim() === "") {
      delete normalized[field];
    }
  }
  if (
    typeof normalized.rentPeriod === "string" &&
    normalized.rentPeriod.trim().toLowerCase() === "null"
  ) {
    normalized.rentPeriod = null;
  }
  return normalized;
};

const cleanupTemporaryImages = async (
  files: Express.Multer.File[]
): Promise<unknown[]> => {
  const errors: unknown[] = [];
  for (const file of files) {
    try {
      await localImageUploadStorage.removeTemporary(file.path);
    } catch (error) {
      errors.push(error);
    }
  }
  return errors;
};

export const propertyController = {
  async listCategories(_req: Request, res: Response, next: NextFunction) {
    try {
      const categories = await propertyService.listCategories();
      res.status(200).json({
        success: true,
        message: "Property categories retrieved",
        data: { categories: categories.map(toCategoryResponse) },
      });
    } catch (error) {
      next(error);
    }
  },

  async search(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await propertyService.search(
        parse(propertySearchSchema, req.query)
      );
      res.status(200).json({
        success: true,
        message: "Properties retrieved",
        data: { properties: result.items.map(toPropertyResponse) },
        meta: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  },

  async latest(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(propertySearchSchema, {
        ...req.query,
        sort: "LATEST",
        sortBy: undefined,
        sortOrder: undefined,
        page: "1",
      });
      const result = await propertyService.search(input);
      res.status(200).json({
        success: true,
        message: "Latest properties retrieved",
        data: { properties: result.items.map(toPropertyResponse) },
        meta: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  },

  async filters(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(propertySearchSchema, req.query);
      const filters = await propertyService.filterOptions(input);
      res.status(200).json({
        success: true,
        message: "Property filter options retrieved",
        data: filters,
      });
    } catch (error) {
      next(error);
    }
  },

  async facets(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(propertySearchSchema, req.query);
      const facets = await propertyService.facets(input);
      res.status(200).json({
        success: true,
        message: "Property search facets retrieved",
        data: facets,
      });
    } catch (error) {
      next(error);
    }
  },

  async suggestions(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(searchSuggestionsSchema, req.query);
      const suggestions = await propertyService.suggestions(input);
      res.status(200).json({
        success: true,
        message: "Property search suggestions retrieved",
        data: suggestions,
      });
    } catch (error) {
      next(error);
    }
  },

  async nearby(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(nearbyPropertySchema, req.query);
      const result = await propertyService.nearby(input);
      res.status(200).json({
        success: true,
        message: "Nearby properties retrieved",
        data: { properties: result.items.map(toPropertyResponse) },
        meta: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  },

  async getPublic(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parse(idSchema, req.params.id);
      const property = await propertyService.getPublic(id);
      res.status(200).json({
        success: true,
        message: "Property retrieved",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      next(error);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    const files = Array.isArray(req.files) ? req.files : [];
    try {
      const input = parse(createPropertySchema, parseMultipartPropertyBody(req.body), {
        userFacing: true,
      });
      const property = await propertyService.create(req.userId!, input, files);
      res.status(201).json({
        success: true,
        message: input.publish ? "Property published" : "Property saved as draft",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      const cleanupErrors = await cleanupTemporaryImages(files);
      next(
        cleanupErrors.length
          ? new AggregateError(
              [error, ...cleanupErrors],
              "Property creation failed and temporary images could not all be removed",
              { cause: error }
            )
          : error
      );
    }
  },

  async listOwned(req: Request, res: Response, next: NextFunction) {
    try {
      const includeArchived = req.query.includeArchived === "true";
      if (
        req.query.includeArchived !== undefined &&
        req.query.includeArchived !== "true" &&
        req.query.includeArchived !== "false"
      ) {
        throw new HttpError(400, "includeArchived must be true or false");
      }
      const properties = await propertyService.listOwned(
        req.userId!,
        includeArchived
      );
      res.status(200).json({
        success: true,
        message: "Seller properties retrieved",
        data: { properties: properties.map(toPropertyResponse) },
      });
    } catch (error) {
      next(error);
    }
  },

  async getOwned(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parse(idSchema, req.params.id);
      const property = await propertyService.getOwned(req.userId!, id);
      res.status(200).json({
        success: true,
        message: "Property retrieved",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      next(error);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    const files = Array.isArray(req.files) ? req.files : [];
    try {
      const id = parse(idSchema, req.params.id);
      const normalizedBody = parseMultipartPropertyBody(req.body);
      const validationBody =
        files.length && typeof normalizedBody === "object" && normalizedBody !== null &&
        !Array.isArray(normalizedBody) &&
        !("media" in normalizedBody)
          ? { ...normalizedBody, media: [] }
          : normalizedBody;
      const parsedInput = parse(updatePropertySchema, validationBody);
      const input =
        files.length &&
        typeof normalizedBody === "object" &&
        normalizedBody !== null &&
        !Array.isArray(normalizedBody) &&
        !("media" in normalizedBody)
          ? { ...parsedInput, media: undefined }
          : parsedInput;
      const property = await propertyService.update(req.userId!, id, input, files);
      res.status(200).json({
        success: true,
        message: "Property updated",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      const cleanupErrors = await cleanupTemporaryImages(files);
      next(
        cleanupErrors.length
          ? new AggregateError(
              [error, ...cleanupErrors],
              "Property update failed and temporary images could not all be removed",
              { cause: error }
            )
          : error
      );
    }
  },

  async updateListingStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parse(idSchema, req.params.id);
      const { status } = parse(updateListingStatusSchema, req.body);
      const property = await propertyService.changeListingStatus(
        req.userId!,
        id,
        status
      );
      res.status(200).json({
        success: true,
        message: `Listing status changed to ${status}`,
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      next(error);
    }
  },

  async archive(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parse(idSchema, req.params.id);
      await propertyService.archive(req.userId!, id);
      res.status(200).json({
        success: true,
        message: "Property archived",
      });
    } catch (error) {
      next(error);
    }
  },
};
