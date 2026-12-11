export const MAX_PROPERTY_MEDIA_ITEMS = 30;
export const MAX_MEDIA_UPLOAD_BYTES = 100 * 1024 * 1024;

export const SUPPORTED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
] as const;

export type SupportedMediaMimeType =
  (typeof SUPPORTED_MEDIA_MIME_TYPES)[number];

export const MEDIA_FILE_EXTENSIONS: Record<SupportedMediaMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
};
