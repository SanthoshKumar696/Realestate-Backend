import { randomUUID } from "node:crypto";
import multer from "multer";
import { NextFunction, Request, Response } from "express";
import { localDocumentStorage } from "../../services/local-document-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MAX_DOCUMENT_UPLOAD_BYTES,
  SUPPORTED_DOCUMENT_MIME_TYPES,
} from "./document.constants";

const acceptedMimeTypes = new Set<string>(SUPPORTED_DOCUMENT_MIME_TYPES);

const parseMultipart = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) =>
      callback(null, localDocumentStorage.temporaryDirectory),
    filename: (_req, _file, callback) =>
      callback(null, `${randomUUID()}.upload`),
  }),
  limits: {
    fileSize: MAX_DOCUMENT_UPLOAD_BYTES,
    files: 1,
    fields: 1,
    fieldSize: 80,
    parts: 2,
  },
  fileFilter: (_req, file, callback) => {
    if (!acceptedMimeTypes.has(file.mimetype)) {
      callback(
        new HttpError(
          400,
          "Supported documents are PDF, JPEG, and PNG files"
        )
      );
      return;
    }
    callback(null, true);
  },
}).single("file");

export const enforceDocumentRequestLimit = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const contentLength = Number(req.headers["content-length"]);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_DOCUMENT_UPLOAD_BYTES
  ) {
    next(new HttpError(413, "Document upload requests must not exceed 20 MiB"));
    return;
  }
  next();
};

export const receivePropertyDocument = (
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
            ? "Document files must not exceed 20 MiB"
            : "Upload one file using the 'file' field and a documentType field"
        )
      );
      return;
    }
    next(error);
  });
};
