import { prisma } from "../../config/database";
import { HttpError } from "../../utils/http-error";
import { CreatePropertyReportInput } from "./report.validation";

const publicPropertyWhere = {
  lifecycle: "ACTIVE" as const,
  availability: "AVAILABLE" as const,
  owner: { is: { accountStatus: "ACTIVE" as const } },
  listing: { is: { status: "PUBLISHED" as const } },
};

export const reportRepository = {
  createForPublicProperty(
    propertyId: string,
    input: CreatePropertyReportInput
  ) {
    return prisma.$transaction(async (transaction) => {
      const property = await transaction.property.findFirst({
        where: { id: propertyId, ...publicPropertyWhere },
        select: { id: true },
      });
      if (!property) {
        throw new HttpError(404, "Property not found");
      }

      return transaction.propertyReport.create({
        data: {
          propertyId,
          reason: input.reason,
          details: input.details || null,
          reporterEmail: input.reporterEmail?.toLowerCase() ?? null,
        },
        select: { id: true },
      });
    });
  },
};
