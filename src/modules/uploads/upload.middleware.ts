import { randomUUID } from "node:crypto";
import path from "node:path";
import multer from "multer";
import { NextFunction, Request, Response } from "express";
import { localImageUploadStorage } from "../../services/local-image-upload-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_IMAGE_UPLOAD_REQUEST_BYTES,
  MAX_IMAGES_PER_REQUEST,
} from "./upload.constants";

const acceptedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/octet-stream",
]);

const imageFileFilter: multer.Options["fileFilter"] = (_req, file, callback) => {
  if (!acceptedMimeTypes.has(file.mimetype)) {
    callback(
      new HttpError(400, "Supported image uploads are JPEG, PNG, and WebP files")
    );
    return;
  }
  const extension = path.extname(file.originalname).toLowerCase();
  if (![".jpg", ".jpeg", ".png", ".webp"].includes(extension)) {
    callback(
      new HttpError(400, "Image files must use a .jpg, .jpeg, .png, or .webp extension")
    );
    return;
  }
  callback(null, true);
};

const createImageMultipartParser = (fields: number, fieldSize: number) =>
  multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) =>
        callback(null, localImageUploadStorage.temporaryDirectory),
      filename: (_req, _file, callback) =>
        callback(null, `${randomUUID()}.upload`),
    }),
    limits: {
      fileSize: MAX_IMAGE_UPLOAD_BYTES,
      files: MAX_IMAGES_PER_REQUEST,
      fields,
      fieldSize,
      parts: MAX_IMAGES_PER_REQUEST + fields,
    },
    fileFilter: imageFileFilter,
  }).array("images", MAX_IMAGES_PER_REQUEST);

const parseMultipart = createImageMultipartParser(0, 200);
const parsePropertyMultipart = createImageMultipartParser(32, 128 * 1024);

const isStorageError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  ["EACCES", "EPERM", "ENOSPC", "EROFS", "ENOENT"].includes(
    String(error.code)
  );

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

const receiveMultipart = (
  parse: ReturnType<typeof createImageMultipartParser>,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  parse(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (isStorageError(error)) {
      next(new HttpError(503, "Image storage is unavailable or cannot write uploads"));
      return;
    }
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      const fieldTooLarge = error.code === "LIMIT_FIELD_VALUE";
      const tooMany =
        error.code === "LIMIT_FILE_COUNT" ||
        error.code === "LIMIT_UNEXPECTED_FILE";
      next(
        new HttpError(
          tooLarge || fieldTooLarge ? 413 : 400,
          tooLarge
            ? "Each image must not exceed 5 MB"
            : fieldTooLarge
              ? "A multipart field exceeds the 128 KB limit"
            : tooMany
              ? "Upload no more than 10 images using the 'images' field"
              : "Use multipart/form-data and upload files using the 'images' field"
        )
      );
      return;
    }
    next(error);
  });
};

export const receiveImages = (
  req: Request,
  res: Response,
  next: NextFunction
): void => receiveMultipart(parseMultipart, req, res, next);

export const receivePropertyImages = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.is("multipart/form-data")) {
    next();
    return;
  }
  receiveMultipart(parsePropertyMultipart, req, res, next);
};
