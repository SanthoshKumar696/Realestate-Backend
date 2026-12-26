import { createLocalFileStorage } from "./local-file-storage";

const storageKeyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export const localImageUploadStorage = createLocalFileStorage(
  "properties",
  storageKeyPattern
);
