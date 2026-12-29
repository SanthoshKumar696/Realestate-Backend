import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { test } from "node:test";
import { swaggerSpec } from "../src/config/swagger";
import { parseMultipartPropertyBody } from "../src/modules/properties/property.controller";
import { PropertyRecord, propertyRepository } from "../src/modules/properties/property.repository";
import { propertyService } from "../src/modules/properties/property.service";
import { createPropertySchema } from "../src/modules/properties/property.validation";
import { localImageUploadStorage } from "../src/services/local-image-upload-storage.service";
import { uploadService } from "../src/modules/uploads/upload.service";
import {
  enforceImageUploadRequestLimit,
  receivePropertyImages,
} from "../src/modules/uploads/upload.middleware";
import { HttpError } from "../src/utils/http-error";

const testPng = Buffer.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0,
]);

const multipartProperty = {
  categoryName: "Residential",
  typeName: "Apartment",
  title: "2 BHK Apartment",
  description: "A fully furnished apartment near local amenities.",
  purpose: "SALE",
  areaValue: "1200",
  areaUnit: "SQ_METER",
  price: "4500000",
  priceNegotiable: "false",
  publish: "true",
  location: JSON.stringify({
    address: "10 Main Road",
    district: "Ranipet",
    pincode: "632401",
    state: "Tamil Nadu",
    city: "Ranipet",
  }),
  details: JSON.stringify({ bhk: 2, bedrooms: 2, bathrooms: 2 }),
  amenities: JSON.stringify(["balcony"]),
  media: JSON.stringify([
    { type: "IMAGE", url: "https://images.example.com/google-property.jpg" },
  ]),
};

test("multipart property fields are parsed to the existing validation types", () => {
  const input = createPropertySchema.parse(
    parseMultipartPropertyBody(multipartProperty)
  );

  assert.equal(input.areaValue, 1200);
  assert.equal(input.price, 4500000);
  assert.equal(input.priceNegotiable, false);
  assert.equal(input.publish, true);
  assert.equal(input.location.city, "Ranipet");
  assert.equal(input.details.bhk, 2);
  assert.deepEqual(input.amenities, ["balcony"]);
  assert.equal(
    input.media[0].url,
    "https://images.example.com/google-property.jpg"
  );
});

test("multipart sale accepts empty rent period, amenities and details", () => {
  const input = createPropertySchema.parse(
    parseMultipartPropertyBody({
      ...multipartProperty,
      rentPeriod: "",
      amenities: "{}",
      details: "{}",
    })
  );

  assert.equal(input.rentPeriod, undefined);
  assert.deepEqual(input.amenities, []);
  assert.deepEqual(input.details, {});

  for (const details of ["", "{}"]) {
    const parsed = createPropertySchema.parse(
      parseMultipartPropertyBody({ ...multipartProperty, details })
    );
    assert.deepEqual(parsed.details, {});
  }

  const withoutOptionalFields = { ...multipartProperty };
  delete (withoutOptionalFields as { amenities?: string }).amenities;
  delete (withoutOptionalFields as { details?: string }).details;
  const parsedWithoutOptionalFields = createPropertySchema.parse(
    parseMultipartPropertyBody(withoutOptionalFields)
  );
  assert.deepEqual(parsedWithoutOptionalFields.amenities, []);
  assert.deepEqual(parsedWithoutOptionalFields.details, {});
});

test("multipart amenities accept empty values and JSON string arrays", () => {
  for (const amenities of ["", "[]", "{}"]) {
    const input = createPropertySchema.parse(
      parseMultipartPropertyBody({ ...multipartProperty, amenities })
    );
    assert.deepEqual(input.amenities, []);
  }

  const input = createPropertySchema.parse(
    parseMultipartPropertyBody({
      ...multipartProperty,
      amenities: '["Parking","Water Supply"]',
    })
  );
  assert.deepEqual(input.amenities, ["Parking", "Water Supply"]);
});

test("blank multipart media is omitted so updates retain existing media", () => {
  const normalized = parseMultipartPropertyBody({
    ...multipartProperty,
    media: "",
  });
  assert.ok(normalized && typeof normalized === "object");
  assert.equal(Object.hasOwn(normalized, "media"), false);
});

test("multipart rental still requires a valid rent period", () => {
  const validRent = createPropertySchema.safeParse(
    parseMultipartPropertyBody({
      ...multipartProperty,
      purpose: "RENT",
      rentPeriod: "MONTHLY",
    })
  );
  assert.equal(validRent.success, true);

  const missingRent = createPropertySchema.safeParse(
    parseMultipartPropertyBody({
      ...multipartProperty,
      purpose: "RENT",
      rentPeriod: "",
    })
  );
  assert.equal(missingRent.success, false);
  if (!missingRent.success) {
    assert.ok(
      missingRent.error.issues.some(
        (issue) =>
          issue.path.join(".") === "rentPeriod" &&
          issue.message === "rentPeriod is required for RENT properties"
      )
    );
  }
});

test("multipart optional numbers and nested detail values are converted safely", () => {
  const normalized = parseMultipartPropertyBody({
    ...multipartProperty,
    deposit: "",
    details: '{"bedrooms":"2","lift":"false"}',
    location: JSON.stringify({
      address: "10 Main Road",
      district: "Ranipet",
      pincode: "632401",
      state: "Tamil Nadu",
      city: "Ranipet",
      latitude: "12.9",
    }),
  }) as Record<string, unknown>;
  const input = createPropertySchema.parse(normalized);

  assert.equal(normalized.deposit, undefined);
  assert.equal(input.details.bedrooms, 2);
  assert.equal(input.details.lift, false);
  assert.equal(input.location.latitude, 12.9);

  const emptyRequiredNumber = createPropertySchema.safeParse(
    parseMultipartPropertyBody({ ...multipartProperty, price: "" })
  );
  assert.equal(emptyRequiredNumber.success, false);
  const emptyRequiredArea = createPropertySchema.safeParse(
    parseMultipartPropertyBody({ ...multipartProperty, areaValue: "" })
  );
  assert.equal(emptyRequiredArea.success, false);
});

test("multipart Land / Farm Land sale accepts empty optional rent period", () => {
  const input = createPropertySchema.parse(
    parseMultipartPropertyBody({
      ...multipartProperty,
      categoryName: "Land",
      typeName: "Farm Land",
      purpose: "SALE",
      areaUnit: "ACRE",
      rentPeriod: "",
      details: "{}",
    })
  );

  assert.equal(input.categoryName, "Land");
  assert.equal(input.typeName, "Farm Land");
  assert.equal(input.areaUnit, "ACRE");
  assert.equal(input.rentPeriod, undefined);
  assert.deepEqual(input.details, {});
});

test("malformed nested multipart JSON returns a client error", () => {
  assert.throws(
    () => parseMultipartPropertyBody({ ...multipartProperty, location: "{" }),
    { message: "location must contain valid JSON" }
  );
  assert.throws(
    () => parseMultipartPropertyBody({ ...multipartProperty, amenities: "[" }),
    { message: "amenities must contain valid JSON" }
  );
  assert.throws(
    () => parseMultipartPropertyBody({ ...multipartProperty, details: "{" }),
    { message: "details must contain valid JSON" }
  );

  const nonObjectDetails = createPropertySchema.safeParse(
    parseMultipartPropertyBody({ ...multipartProperty, details: "[]" })
  );
  assert.equal(nonObjectDetails.success, false);
});

test("property multipart middleware accepts nested fields and multiple binary images", async () => {
  const app = express();
  app.post(
    "/seller/properties",
    enforceImageUploadRequestLimit,
    receivePropertyImages,
    async (req, res, next) => {
      const files = Array.isArray(req.files) ? req.files : [];
      try {
        const input = createPropertySchema.parse(
          parseMultipartPropertyBody(req.body)
        );
        res.status(200).json({
          city: input.location.city,
          areaValue: input.areaValue,
          publish: input.publish,
          fileCount: files.length,
        });
      } catch (error) {
        next(error);
      } finally {
        await Promise.all(
          files.map((file) => localImageUploadStorage.removeTemporary(file.path))
        );
      }
    }
  );
  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      res.status(error instanceof HttpError ? error.status : 500).json({
        message: error instanceof Error ? error.message : "Request failed",
      });
    }
  );
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    const form = new FormData();
    for (const [field, value] of Object.entries(multipartProperty)) {
      form.append(field, value);
    }
    form.append("images", new Blob([Buffer.from([0xff, 0xd8, 0xff])], {
      type: "image/jpeg",
    }), "camera.jpg");
    form.append("images", new Blob([Buffer.from(testPng)], {
      type: "image/png",
    }), "gallery.png");
    const response = await fetch(
      `http://127.0.0.1:${address.port}/seller/properties`,
      { method: "POST", body: form }
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      city: "Ranipet",
      areaValue: 1200,
      publish: true,
      fileCount: 2,
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});

test("Swagger exposes a multipart binary image array on property creation", () => {
  const requestBody =
    swaggerSpec.paths["/api/v1/seller/properties"].post.requestBody;
  const schema = requestBody.content["multipart/form-data"].schema;

  assert.equal(schema.properties.images.type, "array");
  assert.equal(schema.properties.images.items.format, "binary");
  assert.equal(schema.properties.media.type, "string");
});

test("property creation combines local uploads with existing external media URLs", async () => {
  const originalFindType = propertyRepository.findType;
  const originalCreate = propertyRepository.create;
  const originalUpload = uploadService.upload;
  let savedMedia: { type: string; url: string }[] = [];
  const uploadedUrl =
    "https://api.example.com/uploads/properties/2c6224b3-117b-4e77-9c2c-b3142ac7bb45.jpg";
  const file = {} as Express.Multer.File;

  propertyRepository.findType = (async () =>
    ({
      id: 2,
      categoryId: 1,
      slug: "apartment",
      category: { slug: "residential" },
    })) as typeof propertyRepository.findType;
  uploadService.upload = (async (files) => {
    assert.deepEqual(files, [file]);
    return [{ type: "IMAGE", url: uploadedUrl }];
  }) as typeof uploadService.upload;
  propertyRepository.create = (async (_ownerId, _categoryId, _typeId, input) => {
    savedMedia = input.media;
    return {} as PropertyRecord;
  }) as typeof propertyRepository.create;

  try {
    const input = createPropertySchema.parse(
      parseMultipartPropertyBody(multipartProperty)
    );
    await propertyService.create(9, input, [file]);
    assert.deepEqual(
      savedMedia.map((media) => media.url),
      [
        "https://images.example.com/google-property.jpg",
        uploadedUrl,
      ]
    );
  } finally {
    propertyRepository.findType = originalFindType;
    propertyRepository.create = originalCreate;
    uploadService.upload = originalUpload;
  }
});

test("file-only property updates retain current media and clean uploads on DB failure", async () => {
  const originalFindOwned = propertyRepository.findOwned;
  const originalUpdate = propertyRepository.update;
  const originalUpload = uploadService.upload;
  const originalRemove = localImageUploadStorage.remove;
  const currentUrl = "https://images.example.com/current.jpg";
  const uploadedUrl =
    "https://api.example.com/uploads/properties/2c6224b3-117b-4e77-9c2c-b3142ac7bb45.jpg";
  const property = {
    lifecycle: "ACTIVE",
    category: { slug: "residential" },
    type: { slug: "apartment" },
    media: [
      {
        id: 1,
        type: "IMAGE",
        url: currentUrl,
        altText: null,
        sortOrder: 0,
        storageKey: null,
      },
    ],
  } as PropertyRecord;
  const file = {} as Express.Multer.File;
  let removedKey = "";
  let updateMedia: { type: string; url: string }[] = [];

  propertyRepository.findOwned = (async () => property) as typeof propertyRepository.findOwned;
  uploadService.upload = (async () => [{ type: "IMAGE", url: uploadedUrl }]) as typeof uploadService.upload;
  propertyRepository.update = (async (_ownerId, _id, input) => {
    updateMedia = input.media ?? [];
    return property;
  }) as typeof propertyRepository.update;
  localImageUploadStorage.remove = (async (key) => {
    removedKey = key;
  }) as typeof localImageUploadStorage.remove;

  try {
    const update = await propertyService.update(9, 5, { title: "Updated title" }, [file]);
    assert.equal(update, property);
    assert.deepEqual(updateMedia.map((media) => media.url), [currentUrl, uploadedUrl]);
    assert.equal(removedKey, "");

    propertyRepository.update = (async () => {
      throw new Error("simulated Prisma save failure");
    }) as typeof propertyRepository.update;
    await assert.rejects(
      propertyService.update(9, 5, { title: "Another title" }, [file]),
      /simulated Prisma save failure/
    );
    assert.equal(
      removedKey,
      "2c6224b3-117b-4e77-9c2c-b3142ac7bb45.jpg"
    );
  } finally {
    propertyRepository.findOwned = originalFindOwned;
    propertyRepository.update = originalUpdate;
    uploadService.upload = originalUpload;
    localImageUploadStorage.remove = originalRemove;
  }
});
