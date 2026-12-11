import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9()\-\s]{8,20}$/, "Enter a valid phone number");

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    address: z.string().trim().min(3).max(300).optional(),
    state: z.string().trim().min(2).max(100).optional(),
    district: z.string().trim().min(2).max(100).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    pincode: z.string().trim().regex(/^[0-9]{5,10}$/).optional(),
    profileImageUrl: z
      .string()
      .url()
      .max(2048)
      .nullable()
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field must be provided",
  });

export const updateContactSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform((value) => value.toLowerCase())
      .optional(),
    phone: phoneSchema.optional(),
  })
  .strict()
  .refine(
    (value) => value.email !== undefined || value.phone !== undefined,
    { message: "Provide an email address, phone number, or both" }
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    newPassword: z.string().min(8).max(72),
  })
  .strict();

export const deactivateAccountSchema = z
  .object({
    password: z.string().min(1).max(72),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
