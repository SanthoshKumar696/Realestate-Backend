import { NextFunction, Request, Response } from "express";
import { parse } from "../../utils/parse";
import { amenityService } from "./amenity.service";
import { listAmenitiesSchema } from "./amenity.validation";

export const amenityController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const { search } = parse(listAmenitiesSchema, req.query);
      const amenities = await amenityService.list(search);
      res.status(200).json({
        success: true,
        message: "Amenities retrieved",
        data: { amenities },
      });
    } catch (error) {
      next(error);
    }
  },
};
