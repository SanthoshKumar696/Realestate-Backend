import { mkdirSync } from "node:fs";
import { rename, unlink } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";
import { HttpError } from "../utils/http-error";

const temporaryNamePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.upload$/i;

const unlinkIfPresent = async (filePath: string): Promise<void> => {
  try {
    await unlink(filePath);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return;
    }
    throw error;
  }
};

export const createLocalFileStorage = (
  area: string,
  storageKeyPattern: RegExp
) => {
  if (!/^[a-z][a-z-]*$/.test(area)) {
    throw new Error("Invalid local storage area");
  }
  const storageDirectory = path.join(env.LOCAL_UPLOAD_DIRECTORY, area);
  const temporaryDirectory = path.join(
    env.LOCAL_UPLOAD_DIRECTORY,
    ".tmp",
    area
  );
  mkdirSync(storageDirectory, { recursive: true });
  mkdirSync(temporaryDirectory, { recursive: true });

  const resolveStoragePath = (storageKey: string): string => {
    if (!storageKeyPattern.test(storageKey)) {
      throw new HttpError(500, "Invalid stored file key");
    }
    return path.join(storageDirectory, storageKey);
  };

  const resolveTemporaryPath = (filePath: string): string => {
    const fileName = path.basename(filePath);
    const expectedPath = path.join(temporaryDirectory, fileName);
    if (
      !temporaryNamePattern.test(fileName) ||
      path.resolve(filePath) !== path.resolve(expectedPath)
    ) {
      throw new HttpError(500, "Invalid temporary file path");
    }
    return expectedPath;
  };

  return {
    temporaryDirectory,
    resolveStoragePath,
    promote(filePath: string, storageKey: string): Promise<void> {
      return rename(
        resolveTemporaryPath(filePath),
        resolveStoragePath(storageKey)
      );
    },
    remove(storageKey: string): Promise<void> {
      return unlinkIfPresent(resolveStoragePath(storageKey));
    },
    removeTemporary(filePath: string): Promise<void> {
      return unlinkIfPresent(resolveTemporaryPath(filePath));
    },
  };
};
