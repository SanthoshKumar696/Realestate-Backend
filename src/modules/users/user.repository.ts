import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import {
  ChangePasswordInput,
  UpdateContactInput,
  UpdateProfileInput,
} from "./user.validation";

export const userRepository = {
  findById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      include: { profile: true, buyerProfile: true, sellerProfile: true },
    });
  },

  findWithPassword(id: number) {
    return prisma.user.findUnique({
      where: { id },
      include: { profile: true, buyerProfile: true, sellerProfile: true },
    });
  },

  async updateProfile(id: number, input: UpdateProfileInput) {
    return prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findUnique({
        where: { id },
        select: { role: true },
      });
      if (!user) return null;
      if (user.role === "BUYER") {
        return transaction.buyerProfile.update({ where: { userId: id }, data: input });
      }
      return transaction.sellerProfile.update({ where: { userId: id }, data: input });
    });
  },

  updateContact(id: number, input: UpdateContactInput) {
    return prisma.user.update({
      where: { id },
      data: {
        email: input.email,
        phone: input.phone,
      },
      include: { profile: true, buyerProfile: true, sellerProfile: true },
    });
  },

  async updatePassword(
    id: number,
    passwordHash: string
  ) {
    return prisma.$transaction(async (transaction) => {
      const user = await transaction.user.update({
        where: { id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
        include: { profile: true, buyerProfile: true, sellerProfile: true },
      });
      await transaction.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await transaction.passwordResetToken.updateMany({
        where: { userId: id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return user;
    });
  },

  async deactivate(id: number) {
    await prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id },
        data: {
          accountStatus: "DEACTIVATED",
          tokenVersion: { increment: 1 },
        },
      });
      await transaction.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await transaction.passwordResetToken.updateMany({
        where: { userId: id, usedAt: null },
        data: { usedAt: new Date() },
      });
    });
  },

  isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    );
  },
};
