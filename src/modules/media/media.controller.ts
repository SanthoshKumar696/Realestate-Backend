import { NextFunction, Request, Response } from "express";
import { localMediaStorage } from "../../services/local-media-storage.service";
import { HttpError } from "../../utils/http-error";
import { parse } from "../../utils/parse";
import { toMediaResponse } from "./media.mapper";
import { mediaService } from "./media.service";
import { mediaIdSchema, uploadMediaSchema } from "./media.validation";

const isMissingFileError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ENOENT";

export const mediaController = {
  async authorizeProperty(req: Request, _res: Response, next: NextFunction) {
    try {
      const propertyId = parse(mediaIdSchema, req.params.propertyId);
      await mediaService.assertCanManageProperty(req.userId!, propertyId);
      next();
    } catch (error) {
      next(error);
    }
  },

  async upload(req: Request, res: Response, next: NextFunction) {
    const file = req.file;
    try {
      if (!file) {
        throw new HttpError(400, "A media file is required in the 'file' field");
      }
      const propertyId = parse(mediaIdSchema, req.params.propertyId);
      const { altText } = parse(uploadMediaSchema, req.body);
      const media = await mediaService.upload(
        req.userId!,
        propertyId,
        file,
        altText
      );
      await localMediaStorage.removeTemporary(file.path);
      res.status(201).json({
        success: true,
        message: "Media uploaded",
        data: { media: toMediaResponse(media) },
      });
    } catch (error) {
      if (file) {
        try {
          await localMediaStorage.removeTemporary(file.path);
        } catch (cleanupError) {
          next(
            new AggregateError(
              [error, cleanupError],
              "Media upload failed and its temporary file could not be removed",
              { cause: error }
            )
          );
          return;
        }
      }
      next(error);
    }
  },

  async setPrimary(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(mediaIdSchema, req.params.propertyId);
      const mediaId = parse(mediaIdSchema, req.params.mediaId);
      const media = await mediaService.setPrimary(
        req.userId!,
        propertyId,
        mediaId
      );
      res.status(200).json({
        success: true,
        message: "Primary media updated",
        data: { media: toMediaResponse(media) },
      });
    } catch (error) {
      next(error);
    }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const propertyId = parse(mediaIdSchema, req.params.propertyId);
      const mediaId = parse(mediaIdSchema, req.params.mediaId);
      await mediaService.delete(req.userId!, propertyId, mediaId);
      res.status(200).json({
        success: true,
        message: "Media deleted",
      });
    } catch (error) {
      next(error);
    }
  },

  async read(req: Request, res: Response, next: NextFunction) {
    try {
      const mediaId = parse(mediaIdSchema, req.params.mediaId);
      const media = await mediaService.getForDelivery(mediaId, req.userId);
      const filePath = localMediaStorage.resolveStoragePath(media.storageKey);
      res.type(media.mimeType);
      res.sendFile(
        filePath,
        {
          headers: {
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": media.isPublic
              ? "public, max-age=300"
              : "private, no-store",
          },
        },
        (error) => {
          if (!error) {
            return;
          }
          if (res.headersSent) {
            req.log.error({ err: error }, "Failed while streaming property media");
            return;
          }
          next(
            isMissingFileError(error)
              ? new HttpError(404, "Media file not found")
              : error
          );
        }
      );
    } catch (error) {
      next(error);
    }
  },
};
