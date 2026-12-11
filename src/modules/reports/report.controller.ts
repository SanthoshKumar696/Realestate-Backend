import { NextFunction, Request, Response } from "express";
import { parse } from "../../utils/parse";
import { reportService } from "./report.service";
import {
  createPropertyReportSchema,
  reportPropertyIdSchema,
} from "./report.validation";

export const reportController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(reportPropertyIdSchema, req.params.propertyId);
      const input = parse(createPropertyReportSchema, req.body);
      await reportService.create(propertyId, input);
      res.status(201).json({
        success: true,
        message: "Property report received",
      });
    } catch (error) {
      next(error);
    }
  },
};
