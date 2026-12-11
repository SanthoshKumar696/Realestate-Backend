import { env } from "../../config/env";

export const toDocumentResponse = (
  document: {
    id: string;
    documentType: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: Date;
  },
  propertyId: string
) => ({
  id: document.id,
  documentType: document.documentType,
  originalName: document.originalName,
  mimeType: document.mimeType,
  sizeBytes: document.sizeBytes,
  contentUrl: new URL(
    `/api/v1/seller/properties/${propertyId}/documents/${document.id}/content`,
    env.API_BASE_URL
  ).toString(),
  createdAt: document.createdAt,
});
