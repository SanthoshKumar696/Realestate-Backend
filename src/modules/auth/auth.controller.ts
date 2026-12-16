import { NextFunction, Request, Response } from "express";
import { parse } from "../../utils/parse";
import { authService } from "./auth.service";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  buyerRegisterSchema,
} from "./auth.validation";

const publicUser = (user: {
  id: number;
  email: string;
  phone: string;
  role: "BUYER" | "SELLER";
  accountStatus: "ACTIVE" | "DEACTIVATED";
  profile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
  } | null;
  buyerProfile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
  } | null;
  sellerProfile?: {
    name: string;
    address: string | null;
    state: string | null;
    district: string | null;
    city: string | null;
    pincode: string | null;
  } | null;
}) => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  role: user.role,
  accountStatus: user.accountStatus,
  profile:
    user.role === "BUYER"
      ? user.buyerProfile ?? user.profile ?? null
      : user.sellerProfile ?? user.profile ?? null,
});

const publicBuyerUser = (user: Parameters<typeof publicUser>[0]) => ({
  id: user.id,
  name: user.profile?.name ?? null,
  email: user.email,
  mobileNumber: user.phone,
  role: user.role,
});

export const authController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(
        parse(registerSchema, req.body, { userFacing: true })
      );
      res.status(201).json({
        success: true,
        message: "Account created",
        data: {
          user: publicUser(result.user),
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(
        parse(loginSchema, req.body, { userFacing: true })
      );
      res.status(200).json({
        success: true,
        message: "Login successful",
        data: {
          user: publicUser(result.user),
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async registerBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.registerBuyer(
        parse(buyerRegisterSchema, req.body, { userFacing: true })
      );
      res.status(201).json({
        success: true,
        message: "Buyer registration successful",
        data: {
          user: publicBuyerUser(result.user),
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async loginBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.loginBuyer(
        parse(loginSchema, req.body, { userFacing: true })
      );
      res.status(200).json({
        success: true,
        message: "Buyer login successful",
        data: {
          user: publicBuyerUser(result.user),
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = parse(refreshSchema, req.body);
      const result = await authService.refresh(refreshToken);
      res.status(200).json({
        success: true,
        message: "Token refreshed",
        data: {
          user: publicUser(result.user),
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(forgotPasswordSchema, req.body);
      await authService.forgotPassword(input);
      res.status(202).json({
        success: true,
        message: "If the account exists, password reset instructions will be sent",
        data: {},
      });
    } catch (error) {
      next(error);
    }
  },

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const input = parse(resetPasswordSchema, req.body);
      await authService.resetPassword(input);
      res.status(200).json({
        success: true,
        message: "Password reset successfully; sign in with your new password",
        data: {},
      });
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = parse(refreshSchema, req.body);
      await authService.logout(refreshToken);
      res.status(200).json({ success: true, message: "Logged out" });
    } catch (error) {
      next(error);
    }
  },

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.getProfile(req.userId!);
      res.status(200).json({
        success: true,
        message: "Profile retrieved",
        data: { user: publicUser(user) },
      });
    } catch (error) {
      next(error);
    }
  },
};