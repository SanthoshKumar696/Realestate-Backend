import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { HttpError } from "../../utils/http-error";
import { parse } from "../../utils/parse";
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
    try {
      const input = parse(createPropertySchema, req.body, { userFacing: true });
      const property = await propertyService.create(req.userId!, input);
      res.status(201).json({
        success: true,
        message: input.publish ? "Property published" : "Property saved as draft",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      next(error);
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
    try {
      const id = parse(idSchema, req.params.id);
      const input = parse(updatePropertySchema, req.body);
      const property = await propertyService.update(req.userId!, id, input);
      res.status(200).json({
        success: true,
        message: "Property updated",
        data: { property: toPropertyResponse(property) },
      });
    } catch (error) {
      next(error);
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
