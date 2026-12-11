import { NextFunction, Request, Response } from "express";
import { parse } from "../../utils/parse";
import { locationService } from "./location.service";
import { locationSuggestionSchema } from "./location.validation";

export const locationController = {
  async suggest(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(locationSuggestionSchema, req.query);
      const suggestions = await locationService.suggest(input);
      res.status(200).json({
        success: true,
        message: "Location suggestions retrieved",
        data: { field: input.field, suggestions },
        meta: { count: suggestions.length },
      });
    } catch (error) {
      next(error);
    }
  },
};
