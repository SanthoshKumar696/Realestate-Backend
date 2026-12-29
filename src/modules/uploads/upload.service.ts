import { randomUUID } from "node:crypto";
import path from "node:path";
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
  filePath: string,
  originalName: string,
  declaredMimeType: string
): Promise<SupportedMediaMimeType> => {
  let file;
  try {
    file = await open(filePath, "r");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      throw new HttpError(400, "Uploaded image file is missing", [], { cause: error });
    }
    throw error;
  }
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
    const extension = path.extname(originalName).toLowerCase();
    const extensionMimeType: Record<string, SupportedMediaMimeType> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
    };
    if (extensionMimeType[extension] !== mimeType) {
      throw new HttpError(
        400,
        "Image file extension does not match its content"
      );
    }
    if (
      declaredMimeType !== "application/octet-stream" &&
      declaredMimeType !== mimeType
    ) {
      throw new HttpError(
        400,
        "Image MIME type does not match its content"
      );
    }
    return mimeType;
  } finally {
    await file.close();
  }
};

const isStorageError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  ["EACCES", "EPERM", "ENOSPC", "EROFS", "ENOENT"].includes(
    String(error.code)
  );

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
        const mimeType = await detectImageMimeType(
          file.path,
          file.originalname,
          file.mimetype
        );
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
      if (isStorageError(error)) {
        throw new HttpError(
          503,
          "Image storage is unavailable or could not write uploaded images",
          [],
          { cause: error }
        );
      }
      throw error;
    }
  },
};
