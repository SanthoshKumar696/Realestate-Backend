import { randomUUID } from "node:crypto";
import { open } from "node:fs/promises";
import { localDocumentStorage } from "../../services/local-document-storage.service";
import { HttpError } from "../../utils/http-error";
import {
  DOCUMENT_FILE_EXTENSIONS,
  SUPPORTED_DOCUMENT_MIME_TYPES,
  SupportedDocumentMimeType,
} from "./document.constants";
import { documentRepository } from "./document.repository";
import { UploadDocumentInput } from "./document.types";

const allowedMimeTypes = new Set<string>(SUPPORTED_DOCUMENT_MIME_TYPES);

const detectMimeType = (header: Buffer): SupportedDocumentMimeType | null => {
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
  if (header.subarray(0, 1024).includes(Buffer.from("%PDF-"))) {
    return "application/pdf";
  }
  return null;
};

const detectUploadedMimeType = async (
  filePath: string
): Promise<SupportedDocumentMimeType> => {
  const file = await open(filePath, "r");
  try {
    const header = Buffer.alloc(1024);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    const detected = detectMimeType(header.subarray(0, bytesRead));
    if (!detected || !allowedMimeTypes.has(detected)) {
      throw new HttpError(400, "The uploaded file is not a supported document");
    }
    return detected;
  } finally {
    await file.close();
  }
};

const sanitizeOriginalName = (name: string): string => {
  const sanitized = name
    .replace(/[\\/]/g, "_")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 255);
  return sanitized || "property-document";
};

export const documentService = {
  async assertCanManageProperty(ownerId: string, propertyId: string): Promise<void> {
    const property = await documentRepository.findManageableProperty(
      ownerId,
      propertyId
    );
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
  },

  async list(ownerId: string, propertyId: string) {
    const property = await documentRepository.findOwnedProperty(
      ownerId,
      propertyId
    );
    if (!property) {
      throw new HttpError(404, "Property not found");
    }
    return documentRepository.listOwned(ownerId, propertyId);
  },

  async upload(
    ownerId: string,
    propertyId: string,
    input: UploadDocumentInput,
    file: Express.Multer.File
  ) {
    await this.assertCanManageProperty(ownerId, propertyId);
    const mimeType = await detectUploadedMimeType(file.path);
    if (file.mimetype !== mimeType) {
      throw new HttpError(400, "Uploaded file content does not match its media type");
    }

    const id = randomUUID();
    const storageKey = `${id}.${DOCUMENT_FILE_EXTENSIONS[mimeType]}`;
    await localDocumentStorage.promote(file.path, storageKey);
    try {
      return await documentRepository.createUploaded({
        id,
        ownerId,
        propertyId,
        documentType: input.documentType,
        originalName: sanitizeOriginalName(file.originalname),
        mimeType,
        sizeBytes: file.size,
        storageKey,
      });
    } catch (error) {
      try {
        await localDocumentStorage.remove(storageKey);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Failed to save the private document and clean up its local file",
          { cause: error }
        );
      }
      throw error;
    }
  },

  async getForOwner(ownerId: string, propertyId: string, documentId: string) {
    const document = await documentRepository.findOwnedDocument(
      ownerId,
      propertyId,
      documentId
    );
    if (!document) {
      throw new HttpError(404, "Document not found");
    }
    if (!allowedMimeTypes.has(document.mimeType)) {
      throw new HttpError(404, "Document not found");
    }
    return document;
  },

  async delete(ownerId: string, propertyId: string, documentId: string) {
    const document = await documentRepository.deleteOwned(
      ownerId,
      propertyId,
      documentId
    );
    if (!document) {
      throw new HttpError(404, "Document not found");
    }
    await localDocumentStorage.remove(document.storageKey);
  },
};
