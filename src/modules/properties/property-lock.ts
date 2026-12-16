import { Prisma } from "@prisma/client";

export const lockPropertyRow = async (
  transaction: Prisma.TransactionClient,
  propertyId: number
): Promise<void> => {
  await transaction.$queryRaw`
    SELECT "id" FROM "Property" WHERE "id" = ${propertyId} FOR UPDATE
  `;
};
