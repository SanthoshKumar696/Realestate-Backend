import { z } from "zod";

export const documentIdSchema = z.coerce.number().int().positive();

export const uploadDocumentSchema = z
  .object({
    documentType: z.enum([
      "TITLE_DEED",
      "TAX_RECEIPT",
      "APPROVAL",
      "NO_OBJECTION_CERTIFICATE",
      "ENCUMBRANCE_CERTIFICATE",
      "FLOOR_PLAN",
      "OTHER",
    ]),
  })
  .strict();
