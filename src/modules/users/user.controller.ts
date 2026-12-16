import { NextFunction, Request, Response } from "express";
import { parse } from "../../utils/parse";
import { userService } from "./user.service";
import {
  changePasswordSchema,
  deactivateAccountSchema,
  updateContactSchema,
  updateProfileSchema,
} from "./user.validation";

const toUserResponse = (user: {
  id: number;
  email: string;
  phone: string;
  role: "BUYER" | "SELLER";
  accountStatus: "ACTIVE" | "DEACTIVATED";
  createdAt: Date;
  updatedAt: Date;
  profile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
    profileImageUrl: string | null;
  } | null;
  buyerProfile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
    profileImageUrl: string | null;
  } | null;
  sellerProfile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
    profileImageUrl: string | null;
  } | null;
}) => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  role: user.role,
  accountStatus: user.accountStatus,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
  profile:
    user.role === "BUYER"
      ? user.buyerProfile ?? user.profile ?? null
      : user.sellerProfile ?? user.profile ?? null,
});

export const userController = {
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await userService.getProfile(req.userId!);
      res.status(200).json({
        success: true,
        message: "Profile retrieved",
        data: { user: toUserResponse(user) },
      });
    } catch (error) {
      next(error);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(updateProfileSchema, req.body);
      const user = await userService.updateProfile(req.userId!, input);
      res.status(200).json({
        success: true,
        message: "Profile updated",
        data: { user: toUserResponse(user) },
      });
    } catch (error) {
      next(error);
    }
  },

  async updateContact(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(updateContactSchema, req.body);
      const user = await userService.updateContact(req.userId!, input);
      res.status(200).json({
        success: true,
        message: "Contact details updated",
        data: { user: toUserResponse(user) },
      });
    } catch (error) {
      next(error);
    }
  },

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(changePasswordSchema, req.body);
      await userService.changePassword(req.userId!, input);
      res.status(200).json({
        success: true,
        message: "Password changed; sign in again with your new password",
      });
    } catch (error) {
      next(error);
    }
  },

  async deactivateAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const { password } = parse(deactivateAccountSchema, req.body);
      await userService.deactivateAccount(req.userId!, password);
      res.status(200).json({
        success: true,
        message: "Account deactivated",
      });
    } catch (error) {
      next(error);
    }
  },
};
