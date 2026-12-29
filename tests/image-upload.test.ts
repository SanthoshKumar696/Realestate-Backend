import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import express from "express";
import app from "../src/app";
import { env } from "../src/config/env";
import { localImageUploadStorage } from "../src/services/local-image-upload-storage.service";
import { uploadController } from "../src/modules/uploads/upload.controller";
import { receiveImages } from "../src/modules/uploads/upload.middleware";
import { uploadService } from "../src/modules/uploads/upload.service";
import { HttpError } from "../src/utils/http-error";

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
    mimetype: "image/png",
    destination: localImageUploadStorage.temporaryDirectory,
    filename,
    path: filePath,
    size: content.length,
  };
};

const startTestServer = async () => {
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  return { server, origin: `http://127.0.0.1:${address.port}` };
};

const stopTestServer = (server: ReturnType<typeof createServer>) =>
  new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

test("multipart API upload returns publicly served URLs for multiple images", async () => {
  const multipartApp = express();
  multipartApp.post(
    "/api/v1/uploads/images",
    receiveImages,
    uploadController.images
  );
  multipartApp.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const status = error instanceof HttpError ? error.status : 500;
      res.status(status).json({
        message: error instanceof Error ? error.message : "Upload failed",
      });
    }
  );
  multipartApp.use(app);
  const server = createServer(multipartApp);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  let storageKeys: string[] = [];

  try {
    const form = new FormData();
    form.append("images", new Blob([testPng], { type: "image/png" }), "phone.png");
    form.append(
      "images",
      new Blob([Buffer.from([0xff, 0xd8, 0xff, 0x00])], {
        type: "image/jpeg",
      }),
      "pc.jpeg"
    );
    const response = await fetch(`${origin}/api/v1/uploads/images`, {
      method: "POST",
      body: form,
    });
    assert.equal(response.status, 200);
    const result = (await response.json()) as {
      success: boolean;
      data: { type: string; url: string }[];
    };
    assert.equal(result.success, true);
    assert.equal(result.data.length, 2);
    assert.ok(result.data.every((image) => image.type === "IMAGE"));
    storageKeys = result.data.map(({ url }) =>
      path.basename(new URL(url).pathname)
    );

    for (const [index, image] of result.data.entries()) {
      const publicImage = await fetch(
        new URL(new URL(image.url).pathname, origin)
      );
      assert.equal(publicImage.status, 200);
      assert.deepEqual(
        Buffer.from(await publicImage.arrayBuffer()),
        index === 0 ? testPng : Buffer.from([0xff, 0xd8, 0xff, 0x00])
      );
    }

    const emptyUpload = await fetch(`${origin}/api/v1/uploads/images`, {
      method: "POST",
      body: new FormData(),
    });
    assert.equal(emptyUpload.status, 400);

    const unsupportedForm = new FormData();
    unsupportedForm.append(
      "images",
      new Blob(["not an image"], { type: "text/plain" }),
      "notes.txt"
    );
    const unsupportedUpload = await fetch(`${origin}/api/v1/uploads/images`, {
      method: "POST",
      body: unsupportedForm,
    });
    assert.equal(unsupportedUpload.status, 400);
  } finally {
    await Promise.all(
      storageKeys.map((storageKey) => localImageUploadStorage.remove(storageKey))
    );
    await stopTestServer(server);
  }
});

test("image upload stores content under a generated public URL", async () => {
  const file = await temporaryImage(testPng);
  let storageKey: string | undefined;
  const { server, origin } = await startTestServer();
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
    const response = await fetch(
      new URL(new URL(image.url).pathname, origin)
    );
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), testPng);
  } finally {
    if (storageKey) {
      await localImageUploadStorage.remove(storageKey);
    } else {
      await localImageUploadStorage.removeTemporary(file.path);
    }
    await stopTestServer(server);
  }
});

test("image upload supports multiple images and validates their MIME and extension", async () => {
  const jpegFile = await temporaryImage(
    Buffer.from([0xff, 0xd8, 0xff, 0x00]),
  );
  jpegFile.originalname = "property.jpeg";
  jpegFile.mimetype = "image/jpeg";
  const pngFile = await temporaryImage(testPng);
  let storageKeys: string[] = [];
  try {
    const uploaded = await uploadService.upload([jpegFile, pngFile]);
    assert.equal(uploaded.length, 2);
    storageKeys = uploaded.map(({ url }) =>
      path.basename(new URL(url).pathname)
    );
    assert.match(storageKeys[0], /^[0-9a-f-]+\.jpg$/i);
    assert.match(storageKeys[1], /^[0-9a-f-]+\.png$/i);

    const mismatched = await temporaryImage(testPng);
    mismatched.originalname = "wrong.jpg";
    await assert.rejects(
      uploadService.upload([mismatched]),
      /extension does not match its content/
    );
    await assert.rejects(access(mismatched.path), { code: "ENOENT" });
  } finally {
    await Promise.all(
      storageKeys.map((storageKey) => localImageUploadStorage.remove(storageKey))
    );
    await Promise.all([
      localImageUploadStorage.removeTemporary(jpegFile.path),
      localImageUploadStorage.removeTemporary(pngFile.path),
    ]);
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
