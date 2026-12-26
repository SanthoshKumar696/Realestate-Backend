import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { env } from "../src/config/env";
import { localImageUploadStorage } from "../src/services/local-image-upload-storage.service";
import { uploadService } from "../src/modules/uploads/upload.service";

const testPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64"
);

const temporaryImage = async (content: Buffer): Promise<Express.Multer.File> => {
  const filename = `${randomUUID()}.upload`;
  const filePath = path.join(
    localImageUploadStorage.temporaryDirectory,
    filename
  );
  await writeFile(filePath, content);
  return {
    fieldname: "images",
    originalname: "sample.png",
    encoding: "7bit",
    mimetype: "application/octet-stream",
    destination: localImageUploadStorage.temporaryDirectory,
    filename,
    path: filePath,
    size: content.length,
  };
};

test("image upload stores content under a generated public URL", async () => {
  const file = await temporaryImage(testPng);
  let storageKey: string | undefined;
  try {
    const [image] = await uploadService.upload([file]);
    const generatedKey = new URL(image.url).pathname.split("/").pop();
    assert.ok(generatedKey);
    storageKey = generatedKey;
    assert.equal(image.type, "IMAGE");
    assert.equal(new URL(image.url).origin, new URL(env.API_BASE_URL).origin);
    assert.match(generatedKey, /^[0-9a-f-]+\.png$/i);
    assert.deepEqual(
      await readFile(localImageUploadStorage.resolveStoragePath(generatedKey)),
      testPng
    );
  } finally {
    if (storageKey) {
      await localImageUploadStorage.remove(storageKey);
    } else {
      await localImageUploadStorage.removeTemporary(file.path);
    }
  }
});

test("image upload rejects invalid file content and removes its temporary file", async () => {
  const file = await temporaryImage(Buffer.from("not an image"));
  await assert.rejects(
    uploadService.upload([file]),
    /not a valid JPEG, PNG, or WebP image/
  );
  await assert.rejects(access(file.path), { code: "ENOENT" });
});
