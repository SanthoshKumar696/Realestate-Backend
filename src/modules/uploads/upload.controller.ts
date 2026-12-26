import { NextFunction, Request, Response } from "express";
import { HttpError } from "../../utils/http-error";
import { uploadService } from "./upload.service";

export const uploadController = {
  async images(req: Request, res: Response, next: NextFunction) {
    const files = Array.isArray(req.files) ? req.files : [];
    try {
      if (files.length === 0) {
        throw new HttpError(400, "At least one image is required in the 'images' field");
      }
      const data = await uploadService.upload(files);
      res.status(200).json({
        success: true,
        message: "Images uploaded successfully",
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
