import bcrypt from "bcrypt";
import { HttpError } from "../../utils/http-error";
import { userRepository } from "./user.repository";
import {
  ChangePasswordInput,
  UpdateContactInput,
  UpdateProfileInput,
} from "./user.validation";

const assertCurrentPassword = async (userId: number, currentPassword: string) => {
  const user = await userRepository.findWithPassword(userId);
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(401, "Current password is incorrect");
  }
  if (user.accountStatus !== "ACTIVE") {
    throw new HttpError(403, "Account is inactive");
  }
  return user;
};

export const userService = {
  async getProfile(userId: number) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new HttpError(404, "User not found");
    }
    return user;
  },

  async updateProfile(userId: number, input: UpdateProfileInput) {
    const user = await userRepository.findById(userId);
    if (!user || (!user.buyerProfile && !user.sellerProfile && !user.profile)) {
      throw new HttpError(404, "User profile not found");
    }
    await userRepository.updateProfile(userId, input);
    const updatedUser = await userRepository.findById(userId);
    if (!updatedUser) {
      throw new HttpError(404, "User not found");
    }
    return updatedUser;
  },

  async updateContact(userId: number, input: UpdateContactInput) {
    await assertCurrentPassword(userId, input.currentPassword);
    try {
      return await userRepository.updateContact(userId, input);
    } catch (error) {
      if (userRepository.isUniqueConstraintError(error)) {
        throw new HttpError(409, "Email address or phone number is already registered");
      }
      throw error;
    }
  },

  async changePassword(userId: number, input: ChangePasswordInput) {
    const user = await assertCurrentPassword(userId, input.currentPassword);
    if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
      throw new HttpError(400, "New password must differ from the current password");
    }
    await userRepository.updatePassword(
      userId,
      await bcrypt.hash(input.newPassword, 12)
    );
  },

  async deactivateAccount(userId: number, password: string) {
    await assertCurrentPassword(userId, password);
    await userRepository.deactivate(userId);
  },
};
