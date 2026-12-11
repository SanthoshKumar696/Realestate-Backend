import { prisma } from "../../config/database";
import { HttpError } from "../../utils/http-error";
import { lockPropertyRow } from "../properties/property-lock";
import { MAX_PROPERTY_DOCUMENTS } from "./document.constants";
import { UploadDocumentInput } from "./document.types";

export const documentRepository = {
  findManageableProperty(ownerId: string, propertyId: string) {
    return prisma.property.findFirst({
      where: { id: propertyId, ownerId, lifecycle: "ACTIVE" },
      select: { id: true },
    });
  },

  findOwnedProperty(ownerId: string, propertyId: string) {
    return prisma.property.findFirst({
      where: { id: propertyId, ownerId },
      select: { id: true },
    });
  },

  listOwned(ownerId: string, propertyId: string) {
    return prisma.propertyDocument.findMany({
      where: { propertyId, property: { is: { ownerId } } },
      select: {
        id: true,
        documentType: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
  },

  createUploaded(
    input: {
      id: string;
      ownerId: string;
      propertyId: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      storageKey: string;
    } & UploadDocumentInput
  ) {
    const { ownerId, ...documentData } = input;
    return prisma.$transaction(async (transaction) => {
      await lockPropertyRow(transaction, documentData.propertyId);
      const property = await transaction.property.findFirst({
        where: {
          id: documentData.propertyId,
          ownerId,
          lifecycle: "ACTIVE",
        },
        select: { id: true },
      });
      if (!property) {
        throw new HttpError(404, "Property not found");
      }

      const count = await transaction.propertyDocument.count({
        where: { propertyId: documentData.propertyId },
      });
      if (count >= MAX_PROPERTY_DOCUMENTS) {
        throw new HttpError(
          409,
          `A property can have no more than ${MAX_PROPERTY_DOCUMENTS} documents`
        );
      }
      return transaction.propertyDocument.create({ data: documentData });
    });
  },

  findOwnedDocument(ownerId: string, propertyId: string, documentId: string) {
    return prisma.propertyDocument.findFirst({
      where: {
        id: documentId,
        propertyId,
        property: { is: { ownerId } },
      },
    });
  },

  deleteOwned(ownerId: string, propertyId: string, documentId: string) {
    return prisma.$transaction(async (transaction) => {
      await lockPropertyRow(transaction, propertyId);
      const property = await transaction.property.findFirst({
        where: { id: propertyId, ownerId },
        select: { id: true },
      });
      if (!property) {
        return null;
      }
      const document = await transaction.propertyDocument.findFirst({
        where: { id: documentId, propertyId },
      });
      if (!document) {
        return null;
      }
      await transaction.propertyDocument.delete({ where: { id: documentId } });
      return document;
    });
  },
};
