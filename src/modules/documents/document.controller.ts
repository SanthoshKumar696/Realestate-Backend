import { NextFunction, Request, Response } from "express";
import { localDocumentStorage } from "../../services/local-document-storage.service";
import { HttpError } from "../../utils/http-error";
import { parse } from "../../utils/parse";
import { toDocumentResponse } from "./document.mapper";
import { documentService } from "./document.service";
import { documentIdSchema, uploadDocumentSchema } from "./document.validation";

const isMissingFileError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ENOENT";

export const documentController = {
  async authorizeProperty(req: Request, _res: Response, next: NextFunction) {
    try {
      const propertyId = parse(documentIdSchema, req.params.propertyId);
      await documentService.assertCanManageProperty(req.userId!, propertyId);
      next();
    } catch (error) {
      next(error);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(documentIdSchema, req.params.propertyId);
      const documents = await documentService.list(req.userId!, propertyId);
      res.status(200).json({
        success: true,
        message: "Private property documents retrieved",
        data: {
          documents: documents.map((document) =>
            toDocumentResponse(document, propertyId)
          ),
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async upload(req: Request, res: Response, next: NextFunction) {
    const file = req.file;
    try {
      if (!file) {
        throw new HttpError(400, "A document file is required in the 'file' field");
      }
      const propertyId = parse(documentIdSchema, req.params.propertyId);
      const input = parse(uploadDocumentSchema, req.body);
      const document = await documentService.upload(
        req.userId!,
        propertyId,
        input,
        file
      );
      await localDocumentStorage.removeTemporary(file.path);
      res.status(201).json({
        success: true,
        message: "Private document uploaded",
        data: { document: toDocumentResponse(document, propertyId) },
      });
    } catch (error) {
      if (file) {
        try {
          await localDocumentStorage.removeTemporary(file.path);
        } catch (cleanupError) {
          next(
            new AggregateError(
              [error, cleanupError],
              "Document upload failed and its temporary file could not be removed",
              { cause: error }
            )
          );
          return;
        }
      }
      next(error);
    }
  },

  async content(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(documentIdSchema, req.params.propertyId);
      const documentId = parse(documentIdSchema, req.params.documentId);
      const document = await documentService.getForOwner(
        req.userId!,
        propertyId,
        documentId
      );
      const filePath = localDocumentStorage.resolveStoragePath(
        document.storageKey
      );
      res.download(
        filePath,
        document.originalName,
        {
          headers: {
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Type": document.mimeType,
          },
        },
        (error) => {
          if (!error) {
            return;
          }
          if (res.headersSent) {
            req.log.error({ err: error }, "Failed while streaming a private document");
            return;
          }
          next(
            isMissingFileError(error)
              ? new HttpError(404, "Document file not found")
              : error
          );
        }
      );
    } catch (error) {
      next(error);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(documentIdSchema, req.params.propertyId);
      const documentId = parse(documentIdSchema, req.params.documentId);
      await documentService.delete(req.userId!, propertyId, documentId);
      res.status(200).json({
        success: true,
        message: "Private document deleted",
      });
    } catch (error) {
      next(error);
    }
  },
};
