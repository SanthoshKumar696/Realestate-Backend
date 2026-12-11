import { randomUUID } from "node:crypto";
import multer from "multer";
import { NextFunction, Request, Response } from "express";
import { localMediaStorage } from "../../services/local-media-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MAX_MEDIA_UPLOAD_BYTES,
  SUPPORTED_MEDIA_MIME_TYPES,
} from "./media.constants";

const acceptedMimeTypes = new Set<string>(SUPPORTED_MEDIA_MIME_TYPES);

const parseMultipart = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) =>
      callback(null, localMediaStorage.temporaryDirectory),
    filename: (_req, _file, callback) =>
      callback(null, `${randomUUID()}.upload`),
  }),
  limits: {
    fileSize: MAX_MEDIA_UPLOAD_BYTES,
    files: 1,
    fields: 1,
    fieldSize: 200,
    parts: 2,
  },
  fileFilter: (_req, file, callback) => {
    if (!acceptedMimeTypes.has(file.mimetype)) {
      callback(
        new HttpError(
          400,
          "Supported uploads are JPEG, PNG, WebP, MP4, and WebM files"
        )
      );
      return;
    }
    callback(null, true);
  },
}).single("file");

export const enforceUploadRequestLimit = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const contentLength = Number(req.headers["content-length"]);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_MEDIA_UPLOAD_BYTES
  ) {
    next(
      new HttpError(
        413,
        `Upload requests must not exceed ${MAX_MEDIA_UPLOAD_BYTES / 1024 / 1024} MiB`
      )
    );
    return;
  }
  next();
};

export const receivePropertyMedia = (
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
      next(
        new HttpError(
          tooLarge ? 413 : 400,
          tooLarge
            ? `Media files must not exceed ${MAX_MEDIA_UPLOAD_BYTES / 1024 / 1024} MiB`
            : "Upload one file using the 'file' field and an optional altText field"
        )
      );
      return;
    }
    next(error);
  });
};
