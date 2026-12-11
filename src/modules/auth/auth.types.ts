import type { UserRole } from "@prisma/client";

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
}

export interface BuyerRegisterInput {
  name: string;
  email: string;
  mobileNumber: string;
  password: string;
  confirmPassword: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
  confirmPassword?: string;
}

export type AccountRole = UserRole;