import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "../../config/database";
import { RegisterInput } from "./auth.types";

export const authRepository = {
  async createUser(
    input: RegisterInput,
    passwordHash: string,
    role: UserRole = "SELLER"
  ) {
    return prisma.$transaction(async (transaction) => {
      const profileData = {
        name: input.name,
        address: input.address,
        state: input.state,
        district: input.district,
        city: input.city,
        pincode: input.pincode,
      };
      return transaction.user.create({
        data: {
          email: input.email,
          phone: input.phone,
          passwordHash,
          role,
          ...(role === "BUYER"
            ? { buyerProfile: { create: profileData } }
            : { sellerProfile: { create: profileData } }),
        },
        include: { buyerProfile: true, sellerProfile: true, profile: true },
      });
    });
  },

  findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: { buyerProfile: true, sellerProfile: true, profile: true },
    });
  },

  findUserById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      include: { buyerProfile: true, sellerProfile: true, profile: true },
    });
  },

  createRefreshToken(userId: number, tokenHash: string, expiresAt: Date) {
    return prisma.refreshToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  async rotateRefreshToken(oldHash: string, newHash: string, expiresAt: Date) {
    return prisma.$transaction(async (transaction) => {
      const current = await transaction.refreshToken.findUnique({
        where: { tokenHash: oldHash },
        include: {
          user: {
            include: { buyerProfile: true, sellerProfile: true, profile: true },
          },
        },
      });

      if (
        !current ||
        current.revokedAt ||
        current.expiresAt <= new Date() ||
        current.user.accountStatus !== "ACTIVE"
      ) {
        return null;
      }

      const revoked = await transaction.refreshToken.updateMany({
        where: {
          id: current.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });

      if (revoked.count !== 1) {
        return null;
      }

      await transaction.refreshToken.create({
        data: { userId: current.userId, tokenHash: newHash, expiresAt },
      });

      return current.user;
    });
  },

  revokeRefreshToken(tokenHash: string) {
    return prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async createPasswordResetToken(
    userId: number,
    tokenHash: string,
    expiresAt: Date
  ) {
    return prisma.$transaction(async (transaction) => {
      await transaction.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      return transaction.passwordResetToken.create({
        data: { userId, tokenHash, expiresAt },
      });
    });
  },

  invalidatePasswordResetToken(tokenHash: string) {
    return prisma.passwordResetToken.updateMany({
      where: { tokenHash, usedAt: null },
      data: { usedAt: new Date() },
    });
  },

  async consumePasswordResetToken(
    tokenHash: string,
    passwordHash: string,
    confirmPassword?: string
  ) {
    return prisma.$transaction(async (transaction) => {
      const resetToken = await transaction.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      const now = new Date();

      if (
        !resetToken ||
        resetToken.usedAt ||
        resetToken.expiresAt <= now ||
        resetToken.user.accountStatus !== "ACTIVE"
      ) {
        return false;
      }

      if (resetToken.user.role === "BUYER" && confirmPassword === undefined) {
        return "CONFIRMATION_REQUIRED" as const;
      }

      const consumed = await transaction.passwordResetToken.updateMany({
        where: {
          id: resetToken.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        return false;
      }

      await transaction.user.update({
        where: { id: resetToken.userId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });
      await transaction.refreshToken.updateMany({
        where: { userId: resetToken.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await transaction.passwordResetToken.updateMany({
        where: {
          userId: resetToken.userId,
          usedAt: null,
        },
        data: { usedAt: now },
      });
      return true;
    });
  },

  isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    );
  },
};