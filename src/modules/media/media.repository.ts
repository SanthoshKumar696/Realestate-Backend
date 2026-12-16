import { MediaType, Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { HttpError } from "../../utils/http-error";
import { env } from "../../config/env";
import { lockPropertyRow } from "../properties/property-lock";
import { MAX_PROPERTY_MEDIA_ITEMS } from "./media.constants";

export const mediaRepository = {
  findManageableProperty(ownerId: number, propertyId: number) {
    return prisma.property.findFirst({
      where: { id: propertyId, ownerId, lifecycle: "ACTIVE" },
      select: { id: true },
    });
  },

  createUploaded(input: {
    ownerId: number;
    propertyId: number;
    type: MediaType;
    url: string;
    storageKey: string;
    mimeType: string;
    altText?: string;
  }) {
    const { ownerId, ...mediaData } = input;
    return prisma.$transaction(async (transaction) => {
      await lockPropertyRow(transaction, mediaData.propertyId);
      const property = await transaction.property.findFirst({
        where: {
          id: mediaData.propertyId,
          ownerId,
          lifecycle: "ACTIVE",
        },
        select: { id: true },
      });
      if (!property) {
        throw new HttpError(404, "Property not found");
      }

      const existing = await transaction.propertyMedia.findMany({
        where: { propertyId: mediaData.propertyId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true, type: true, sortOrder: true },
      });
      if (existing.length >= MAX_PROPERTY_MEDIA_ITEMS) {
        throw new HttpError(
          409,
          `A property can have no more than ${MAX_PROPERTY_MEDIA_ITEMS} media items`
        );
      }

      const isFirstImage =
        mediaData.type === "IMAGE" &&
        !existing.some((media) => media.type === "IMAGE");
      if (isFirstImage) {
        for (const media of existing) {
          await transaction.propertyMedia.update({
            where: { id: media.id },
            data: { sortOrder: media.sortOrder + 1 },
          });
        }
      }
      const sortOrder = isFirstImage
        ? 0
        : existing.reduce(
            (maximum, media) => Math.max(maximum, media.sortOrder),
            -1
          ) + 1;
      const created = await transaction.propertyMedia.create({
        data: { ...mediaData, sortOrder },
      });
      const url = new URL(`/api/v1/media/${created.id}`, env.API_BASE_URL).toString();
      if (created.url !== url) {
        return transaction.propertyMedia.update({
          where: { id: created.id },
          data: { url },
        });
      }
      return created;
    });
  },

  findForDelivery(id: number) {
    return prisma.propertyMedia.findUnique({
      where: { id },
      select: {
        id: true,
        storageKey: true,
        mimeType: true,
        property: {
          select: {
            ownerId: true,
            lifecycle: true,
            availability: true,
            owner: { select: { accountStatus: true } },
            listing: { select: { status: true } },
          },
        },
      },
    });
  },

  setPrimary(ownerId: number, propertyId: number, mediaId: number) {
    return prisma.$transaction(async (transaction) => {
      await lockPropertyRow(transaction, propertyId);
      const property = await transaction.property.findFirst({
        where: { id: propertyId, ownerId, lifecycle: "ACTIVE" },
        select: { id: true },
      });
      if (!property) {
        return null;
      }
      const selected = await transaction.propertyMedia.findFirst({
        where: { id: mediaId, propertyId, type: "IMAGE" },
      });
      if (!selected) {
        return null;
      }
      const others = await transaction.propertyMedia.findMany({
        where: { propertyId, id: { not: mediaId } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true },
      });
      const orderedIds = [mediaId, ...others.map((media) => media.id)];
      for (const [sortOrder, id] of orderedIds.entries()) {
        await transaction.propertyMedia.update({
          where: { id },
          data: { sortOrder },
        });
      }
      return transaction.propertyMedia.findUnique({ where: { id: mediaId } });
    });
  },

  deleteOwned(ownerId: number, propertyId: number, mediaId: number) {
    return prisma.$transaction(async (transaction) => {
      await lockPropertyRow(transaction, propertyId);
      const property = await transaction.property.findFirst({
        where: { id: propertyId, ownerId, lifecycle: "ACTIVE" },
        select: { id: true },
      });
      if (!property) {
        return null;
      }
      const media = await transaction.propertyMedia.findFirst({
        where: { id: mediaId, propertyId },
      });
      if (!media) {
        return null;
      }
      await transaction.propertyMedia.delete({ where: { id: mediaId } });
      const remaining = await transaction.propertyMedia.findMany({
        where: { propertyId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true, type: true },
      });
      const primaryImage = remaining.find((item) => item.type === "IMAGE");
      const reordered = primaryImage
        ? [primaryImage, ...remaining.filter((item) => item.id !== primaryImage.id)]
        : remaining;
      for (const [sortOrder, item] of reordered.entries()) {
        await transaction.propertyMedia.update({
          where: { id: item.id },
          data: { sortOrder },
        });
      }
      return media;
    });
  },
};
