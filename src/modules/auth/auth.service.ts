import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { emailService } from "../../services/email.service";
import { HttpError } from "../../utils/http-error";
import { authRepository } from "./auth.repository";
import {
  BuyerRegisterInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  AccountRole,
} from "./auth.types";

const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const resetTokenLifetimeMs = 60 * 60 * 1000;

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const createRefreshToken = (): string => randomBytes(48).toString("base64url");

const issueSession = async (
  user: NonNullable<Awaited<ReturnType<typeof authRepository.findUserById>>>
) => {
  const refreshToken = createRefreshToken();
  await authRepository.createRefreshToken(
    user.id,
    hashToken(refreshToken),
    new Date(Date.now() + refreshLifetimeMs)
  );
  return {
    accessToken: jwt.sign(
      { tokenVersion: user.tokenVersion, role: user.role },
      env.JWT_ACCESS_SECRET,
      {
        subject: String(user.id),
        expiresIn: "15m",
        algorithm: "HS256",
      }
    ),
    refreshToken,
  };
};

const createAccount = async (input: RegisterInput, role: AccountRole) => {
  try {
    const user = await authRepository.createUser(
      input,
      await bcrypt.hash(input.password, 12),
      role
    );
    return { user, ...(await issueSession(user)) };
  } catch (error) {
    if (authRepository.isUniqueConstraintError(error)) {
      throw new HttpError(409, "Email address or phone number is already registered");
    }
    throw error;
  }
};

const loginAsRole = async (input: LoginInput, role: AccountRole) => {
  const user = await authRepository.findUserByEmail(input.email);
  const passwordMatches = user
    ? await bcrypt.compare(input.password, user.passwordHash)
    : false;
  if (
    !user ||
    user.role !== role ||
    user.accountStatus !== "ACTIVE" ||
    !passwordMatches
  ) {
    throw new HttpError(401, "Invalid email or password");
  }
  return { user, ...(await issueSession(user)) };
};

export const authService = {
  async register(input: RegisterInput) {
    return createAccount(input, "SELLER");
  },

  async registerBuyer(input: BuyerRegisterInput) {
    if (input.password !== input.confirmPassword) {
      throw new HttpError(400, "Passwords do not match");
    }
    return createAccount(
      {
        name: input.name,
        email: input.email,
        phone: input.mobileNumber,
        password: input.password,
      },
      "BUYER"
    );
  },

  async login(input: LoginInput) {
    return loginAsRole(input, "SELLER");
  },

  async loginBuyer(input: LoginInput) {
    return loginAsRole(input, "BUYER");
  },

  async refresh(refreshToken: string) {
    const nextRefreshToken = createRefreshToken();
    const user = await authRepository.rotateRefreshToken(
      hashToken(refreshToken),
      hashToken(nextRefreshToken),
      new Date(Date.now() + refreshLifetimeMs)
    );
    if (!user) {
      throw new HttpError(401, "Invalid or expired refresh token");
    }
    if (user.accountStatus !== "ACTIVE") {
      throw new HttpError(401, "Account is inactive");
    }
    return {
      user,
      accessToken: jwt.sign(
        { tokenVersion: user.tokenVersion, role: user.role },
        env.JWT_ACCESS_SECRET,
        {
          subject: String(user.id),
          expiresIn: "15m",
          algorithm: "HS256",
        }
      ),
      refreshToken: nextRefreshToken,
    };
  },

  async forgotPassword(input: ForgotPasswordInput) {
    emailService.assertConfigured();
    const user = await authRepository.findUserByEmail(input.email);
    if (!user || user.accountStatus !== "ACTIVE") {
      return;
    }

    const resetToken = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(resetToken);
    await authRepository.createPasswordResetToken(
      user.id,
      tokenHash,
      new Date(Date.now() + resetTokenLifetimeMs)
    );

    try {
      await emailService.sendPasswordReset(user.email, resetToken);
    } catch (error) {
      await authRepository.invalidatePasswordResetToken(tokenHash);
      if (error instanceof HttpError && error.status === 503) {
        throw error;
      }
      throw new HttpError(
        503,
        "Unable to deliver password reset email",
        [],
        { cause: error }
      );
    }
  },

  async resetPassword(input: ResetPasswordInput) {
    if (
      input.confirmPassword !== undefined &&
      input.newPassword !== input.confirmPassword
    ) {
      throw new HttpError(400, "Passwords do not match");
    }
    const updated = await authRepository.consumePasswordResetToken(
      hashToken(input.token),
      await bcrypt.hash(input.newPassword, 12),
      input.confirmPassword
    );
    if (updated === "CONFIRMATION_REQUIRED") {
      throw new HttpError(400, "confirmPassword is required to reset a buyer password");
    }
    if (!updated) {
      throw new HttpError(400, "Invalid or expired password reset token");
    }
  },

  async logout(refreshToken: string) {
    await authRepository.revokeRefreshToken(hashToken(refreshToken));
  },

  async getProfile(userId: number) {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new HttpError(404, "User not found");
    }
    return user;
  },
};