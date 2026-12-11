export const MAX_PROPERTY_DOCUMENTS = 20;
export const MAX_DOCUMENT_UPLOAD_BYTES = 20 * 1024 * 1024;

export const SUPPORTED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export type SupportedDocumentMimeType =
  (typeof SUPPORTED_DOCUMENT_MIME_TYPES)[number];

export const DOCUMENT_FILE_EXTENSIONS: Record<
  SupportedDocumentMimeType,
  string
> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
