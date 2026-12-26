import { randomUUID } from "node:crypto";
import multer from "multer";
import { NextFunction, Request, Response } from "express";
import { localImageUploadStorage } from "../../services/local-image-upload-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_IMAGE_UPLOAD_REQUEST_BYTES,
  MAX_IMAGES_PER_REQUEST,
} from "./upload.constants";

const parseMultipart = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) =>
      callback(null, localImageUploadStorage.temporaryDirectory),
    filename: (_req, _file, callback) =>
      callback(null, `${randomUUID()}.upload`),
  }),
  limits: {
    fileSize: MAX_IMAGE_UPLOAD_BYTES,
    files: MAX_IMAGES_PER_REQUEST,
    fields: 0,
    parts: MAX_IMAGES_PER_REQUEST,
  },
}).array("images", MAX_IMAGES_PER_REQUEST);

export const enforceImageUploadRequestLimit = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const contentLength = Number(req.headers["content-length"]);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_IMAGE_UPLOAD_REQUEST_BYTES
  ) {
    next(new HttpError(413, "Image upload requests must not exceed 51 MiB"));
    return;
  }
  next();
};

export const receiveImages = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  parseMultipart(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      const tooMany =
        error.code === "LIMIT_FILE_COUNT" ||
        error.code === "LIMIT_UNEXPECTED_FILE";
      next(
        new HttpError(
          tooLarge ? 413 : 400,
          tooLarge
            ? "Each image must not exceed 5 MB"
            : tooMany
              ? "Upload no more than 10 images using the 'images' field"
              : "Upload image files using the 'images' field"
        )
      );
      return;
    }
    next(error);
  });
};
