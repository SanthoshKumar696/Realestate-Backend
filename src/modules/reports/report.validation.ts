import { z } from "zod";

export const reportPropertyIdSchema = z.coerce.number().int().positive();

export const createPropertyReportSchema = z
  .object({
    reason: z.enum([
      "INACCURATE_INFORMATION",
      "SUSPECTED_FRAUD",
      "DUPLICATE_LISTING",
      "INAPPROPRIATE_CONTENT",
      "PROPERTY_UNAVAILABLE",
      "OTHER",
    ]),
    details: z.string().trim().max(2000).optional(),
    reporterEmail: z.email().max(320).optional(),
  })
  .strict();

export type CreatePropertyReportInput = z.infer<
  typeof createPropertyReportSchema
>;
