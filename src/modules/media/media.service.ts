import { MediaType } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import { env } from "../../config/env";
import { localMediaStorage } from "../../services/local-media-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  MEDIA_FILE_EXTENSIONS,
  MAX_PROPERTY_MEDIA_ITEMS,
  SUPPORTED_MEDIA_MIME_TYPES,
  SupportedMediaMimeType,
} from "./media.constants";
import { mediaRepository } from "./media.repository";

const allowedMimeTypes = new Set<string>(SUPPORTED_MEDIA_MIME_TYPES);

const detectMimeType = (header: Buffer): SupportedMediaMimeType | null => {
  if (
    header.length >= 3 &&
    header[0] === 0xff &&
    header[1] === 0xd8 &&
    header[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    header.length >= 8 &&
    header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return "image/png";
  }
  if (
    header.length >= 12 &&
    header.toString("ascii", 0, 4) === "RIFF" &&
    header.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    header.length >= 12 &&
    header.toString("ascii", 4, 8) === "ftyp"
  ) {
    return "video/mp4";
  }
  if (
    header.length >= 4 &&
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return "video/webm";
  }
  return null;
};

const detectUploadedMimeType = async (
  filePath: string
): Promise<SupportedMediaMimeType> => {
  const file = await open(filePath, "r");
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    const detected = detectMimeType(header.subarray(0, bytesRead));
    if (!detected || !allowedMimeTypes.has(detected)) {
      throw new HttpError(400, "The uploaded file is not a supported image or video");
    }
    return detected;
  } finally {
    await file.close();
  }
};

export const mediaService = {
  async assertCanManageProperty(ownerId: string, propertyId: string): Promise<void> {
    const property = await mediaRepository.findManageableProperty(ownerId, propertyId);
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
  },

  async upload(
    ownerId: string,
    propertyId: string,
    file: Express.Multer.File,
    altText?: string
  ) {
    await this.assertCanManageProperty(ownerId, propertyId);
    const mimeType = await detectUploadedMimeType(file.path);
    if (file.mimetype !== mimeType) {
      throw new HttpError(400, "Uploaded file content does not match its media type");
    }
    const id = randomUUID();
    const storageKey = `${id}.${MEDIA_FILE_EXTENSIONS[mimeType]}`;
    const type: MediaType = mimeType.startsWith("image/") ? "IMAGE" : "VIDEO";
    const url = new URL(`/api/v1/media/${id}`, env.API_BASE_URL).toString();

    await localMediaStorage.promote(file.path, storageKey);
    try {
      return await mediaRepository.createUploaded({
        id,
        ownerId,
        propertyId,
        type,
        url,
        storageKey,
        mimeType,
        altText,
      });
    } catch (error) {
      try {
        await localMediaStorage.remove(storageKey);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Failed to save uploaded media and clean up its local file",
          { cause: error }
        );
      }
      throw error;
    }
  },

  async getForDelivery(mediaId: string, requestingUserId?: string) {
    const media = await mediaRepository.findForDelivery(mediaId);
    if (!media || !media.storageKey || !media.mimeType) {
      throw new HttpError(404, "Media not found");
    }
    if (!allowedMimeTypes.has(media.mimeType)) {
      throw new HttpError(404, "Media not found");
    }

    const isPublic =
      media.property.lifecycle === "ACTIVE" &&
      media.property.availability === "AVAILABLE" &&
      media.property.owner.accountStatus === "ACTIVE" &&
      media.property.listing?.status === "PUBLISHED";
    if (!isPublic && media.property.ownerId !== requestingUserId) {
      throw new HttpError(404, "Media not found");
    }
    return {
      storageKey: media.storageKey,
      mimeType: media.mimeType,
      isPublic,
    };
  },

  async setPrimary(ownerId: string, propertyId: string, mediaId: string) {
    const media = await mediaRepository.setPrimary(ownerId, propertyId, mediaId);
    if (!media) {
      throw new HttpError(404, "Media not found");
    }
    return media;
  },

  async delete(ownerId: string, propertyId: string, mediaId: string) {
    const media = await mediaRepository.deleteOwned(ownerId, propertyId, mediaId);
    if (!media) {
      throw new HttpError(404, "Media not found");
    }
    if (media.storageKey) {
      await localMediaStorage.remove(media.storageKey);
    }
  },
};
