import { z } from "zod";

export const mediaIdSchema = z.coerce.number().int().positive();

export const uploadMediaSchema = z
  .object({
    altText: z.string().trim().max(200).optional(),
  })
  .strict();
