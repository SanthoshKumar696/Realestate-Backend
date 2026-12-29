import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { test } from "node:test";
import { prisma } from "../src/config/database";
import {
  PropertyRecord,
  propertyRepository,
} from "../src/modules/properties/property.repository";
import { updatePropertySchema } from "../src/modules/properties/property.validation";

test("property media updates keep matching records and delete only omitted media", async () => {
  const originalFindFirst = prisma.property.findFirst;
  const originalTransaction = prisma.$transaction;
  const originalFindOwned = propertyRepository.findOwned;
  const existingMedia = [
    { id: 10, url: "https://images.example.com/keep.jpg" },
    { id: 11, url: "https://images.example.com/remove.jpg" },
  ];
  const calls: { updated: unknown[]; created: unknown[]; deleted: unknown[] } = {
    updated: [],
    created: [],
    deleted: [],
  };
  const transaction = {
    $queryRaw: async () => [],
    property: { update: async () => ({}) },
    propertyMedia: {
      findMany: async () => existingMedia,
      update: async (args: unknown) => {
        calls.updated.push(args);
        return {};
      },
      create: async (args: unknown) => {
        calls.created.push(args);
        return {};
      },
      deleteMany: async (args: unknown) => {
        calls.deleted.push(args);
        return { count: 1 };
      },
    },
  } as unknown as Prisma.TransactionClient;

  prisma.property.findFirst = (async () => ({ id: 7 })) as typeof prisma.property.findFirst;
  prisma.$transaction = (async (
    callback: (transaction: Prisma.TransactionClient) => Promise<unknown>
  ) => callback(transaction)) as typeof prisma.$transaction;
  propertyRepository.findOwned = (async () => ({} as PropertyRecord)) as typeof propertyRepository.findOwned;

  try {
    await propertyRepository.update(
      3,
      7,
      updatePropertySchema.parse({
        media: [
          { type: "IMAGE", url: existingMedia[0].url },
          { type: "IMAGE", url: "https://images.example.com/new.jpg" },
        ],
      })
    );

    assert.equal(calls.updated.length, 1);
    assert.deepEqual(calls.updated[0], {
      where: { id: 10 },
      data: { type: "IMAGE", altText: undefined, sortOrder: 0 },
    });
    assert.equal(calls.created.length, 1);
    assert.deepEqual(calls.deleted[0], {
      where: { propertyId: 7, id: { notIn: [10] } },
    });
  } finally {
    prisma.property.findFirst = originalFindFirst;
    prisma.$transaction = originalTransaction;
    propertyRepository.findOwned = originalFindOwned;
  }
});
