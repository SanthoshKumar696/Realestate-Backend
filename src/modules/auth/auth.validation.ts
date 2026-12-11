import { z } from "zod";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9()\-\s]{8,20}$/, "Enter a valid phone number");

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  phone: phoneSchema,
  password: z.string().min(8).max(72),
  address: z.string().trim().min(3).max(300),
  state: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^[0-9]{5,10}$/),
});

export const buyerRegisterSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
    mobileNumber: phoneSchema,
    password: z.string().min(8).max(72),
    confirmPassword: z.string().min(8).max(72),
  })
  .strict()
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(32).max(200),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  newPassword: z.string().min(8).max(72),
  confirmPassword: z.string().min(8).max(72).optional(),
}).refine(
  (value) =>
    value.confirmPassword === undefined ||
    value.newPassword === value.confirmPassword,
  {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  }
);