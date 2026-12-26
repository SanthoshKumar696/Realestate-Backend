import { z } from "zod";

const optionalLocationFilter = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength).optional();

export const locationSuggestionSchema = z
  .object({
    field: z.enum(["country", "state", "district", "city", "locality", "pincode"]),
    query: z.string().trim().min(1).max(120).optional(),
    country: optionalLocationFilter(100),
    state: optionalLocationFilter(100),
    district: optionalLocationFilter(100),
    city: optionalLocationFilter(100),
    locality: optionalLocationFilter(120),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .refine(
    (input) =>
      input.field !== "pincode" ||
      input.query === undefined ||
      /^[0-9]{1,10}$/.test(input.query),
    { path: ["query"], message: "Pincode searches must contain digits only" }
  );

export const locationSearchSchema = z
  .object({
    q: z.string().trim().min(1).max(120),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
