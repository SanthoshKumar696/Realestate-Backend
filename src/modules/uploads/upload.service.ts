import { randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import { env } from "../../config/env";
import { localImageUploadStorage } from "../../services/local-image-upload-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MEDIA_FILE_EXTENSIONS,
  SupportedMediaMimeType,
} from "../media/media.constants";
import { detectMimeType } from "../media/media.service";

const imageMimeTypes = new Set<SupportedMediaMimeType>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const detectImageMimeType = async (
  filePath: string
): Promise<SupportedMediaMimeType> => {
  const file = await open(filePath, "r");
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    const mimeType = detectMimeType(header.subarray(0, bytesRead));
    if (!mimeType || !imageMimeTypes.has(mimeType)) {
      throw new HttpError(
        400,
        "Uploaded file is not a valid JPEG, PNG, or WebP image"
      );
    }
    return mimeType;
  } finally {
    await file.close();
  }
};

export const uploadService = {
  async upload(files: Express.Multer.File[]) {
    const promotedKeys: string[] = [];

    try {
      const images: {
        file: Express.Multer.File;
        mimeType: SupportedMediaMimeType;
        storageKey: string;
      }[] = [];
      for (const file of files) {
        const mimeType = await detectImageMimeType(file.path);
        images.push({
          file,
          mimeType,
          storageKey: `${randomUUID()}.${MEDIA_FILE_EXTENSIONS[mimeType]}`,
        });
      }

      for (const image of images) {
        await localImageUploadStorage.promote(
          image.file.path,
          image.storageKey
        );
        promotedKeys.push(image.storageKey);
      }

      return images.map(({ storageKey }) => ({
        type: "IMAGE" as const,
        url: new URL(
          `/uploads/properties/${storageKey}`,
          env.API_BASE_URL
        ).toString(),
      }));
    } catch (error) {
      const cleanupErrors: unknown[] = [];
      for (const file of files) {
        try {
          await localImageUploadStorage.removeTemporary(file.path);
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError);
        }
      }
      for (const storageKey of promotedKeys) {
        try {
          await localImageUploadStorage.remove(storageKey);
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError);
        }
      }
      if (cleanupErrors.length) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          "Image upload failed and temporary files could not all be removed",
          { cause: error }
        );
      }
      throw error;
    }
  },
};
