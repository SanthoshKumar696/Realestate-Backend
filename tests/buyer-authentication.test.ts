import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { authRepository } from "../src/modules/auth/auth.repository";
import { authService } from "../src/modules/auth/auth.service";
import {
  buyerRegisterSchema,
  resetPasswordSchema,
} from "../src/modules/auth/auth.validation";
import { emailService } from "../src/services/email.service";
import { HttpError } from "../src/utils/http-error";
import { env } from "../src/config/env";
import { requireRole } from "../src/middleware/authenticate";
import { authController } from "../src/modules/auth/auth.controller";

const makeUser = (role: "BUYER" | "SELLER") => {
  const now = new Date();
  return {
    id: "00000000-0000-4000-8000-000000000001",
    email: "person@example.com",
    phone: "9876543210",
    passwordHash: "",
    role,
    accountStatus: "ACTIVE" as const,
    tokenVersion: 0,
    createdAt: now,
    updatedAt: now,
    profile: {
      userId: "00000000-0000-4000-8000-000000000001",
      name: "Santhosh Kumar",
      address: null,
      state: null,
      district: null,
      city: null,
      pincode: null,
      profileImageUrl: null,
      createdAt: now,
      updatedAt: now,
    },
  };
};

const testBuyerInput = {
  name: "Santhosh Kumar",
  email: "santhosh@example.com",
  mobileNumber: "9876543210",
  password: "Test@12345",
  confirmPassword: "Test@12345",
};

const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

test("buyer registration validates all required fields and matching passwords", () => {
  assert.equal(buyerRegisterSchema.safeParse(testBuyerInput).success, true);
  assert.equal(
    buyerRegisterSchema.safeParse({ ...testBuyerInput, email: "bad-email" }).success,
    false
  );
  assert.equal(
    buyerRegisterSchema.safeParse({ ...testBuyerInput, name: undefined }).success,
    false
  );
  assert.equal(
    buyerRegisterSchema.safeParse({ ...testBuyerInput, mobileNumber: "abc" }).success,
    false
  );
  assert.equal(
    buyerRegisterSchema.safeParse({ ...testBuyerInput, password: "" }).success,
    false
  );
  assert.equal(
    buyerRegisterSchema.safeParse({ ...testBuyerInput, password: "weak" }).success,
    false
  );
  assert.equal(
    buyerRegisterSchema.safeParse({
      ...testBuyerInput,
      confirmPassword: "Different@123",
    }).success,
    false
  );
});

test("buyer registration hashes credentials, maps mobile number, and issues a BUYER token", async (t) => {
  const user = makeUser("BUYER");
  let savedInput: unknown;
  let savedHash = "";
  let savedRole = "";

  t.mock.method(authRepository, "createUser", async (input, passwordHash, role) => {
    savedInput = input;
    savedHash = passwordHash;
    savedRole = role;
    return user as never;
  });
  t.mock.method(authRepository, "createRefreshToken", async () => undefined as never);

  const result = await authService.registerBuyer(testBuyerInput);
  assert.equal(savedRole, "BUYER");
  assert.deepEqual(savedInput, {
    name: testBuyerInput.name,
    email: testBuyerInput.email,
    phone: testBuyerInput.mobileNumber,
    password: testBuyerInput.password,
  });
  assert.notEqual(savedHash, testBuyerInput.password);
  assert.equal(await bcrypt.compare(testBuyerInput.password, savedHash), true);

  const claims = jwt.verify(result.accessToken, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
  assert.equal(claims.sub, user.id);
  assert.equal(claims.role, "BUYER");
  assert.equal(result.user.role, "BUYER");
});

test("duplicate buyer identities return a conflict", async (t) => {
  const duplicateError = new Error("unique constraint");
  t.mock.method(authRepository, "createUser", async () => {
    throw duplicateError;
  });
  t.mock.method(authRepository, "isUniqueConstraintError", (error) => error === duplicateError);

  await assert.rejects(
    authService.registerBuyer(testBuyerInput),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 409 &&
      error.message.includes("already registered")
  );
});

test("existing seller registration explicitly retains the SELLER role", async (t) => {
  const user = makeUser("SELLER");
  let savedRole = "";
  t.mock.method(authRepository, "createUser", async (_input, _hash, role) => {
    savedRole = role;
    return user as never;
  });
  t.mock.method(authRepository, "createRefreshToken", async () => undefined as never);

  await authService.register({
    name: "Existing Seller",
    email: "seller@example.com",
    phone: "9876543210",
    password: "Test@12345",
    address: "10 Main Road",
    state: "Tamil Nadu",
    district: "Ranipet",
    city: "Ranipet",
    pincode: "632401",
  });
  assert.equal(savedRole, "SELLER");
});

test("buyer and seller login enforce account roles and retain seller login", async (t) => {
  const password = "Test@12345";
  const buyer = { ...makeUser("BUYER"), passwordHash: await bcrypt.hash(password, 4) };
  const seller = { ...makeUser("SELLER"), passwordHash: await bcrypt.hash(password, 4) };
  let currentUser = buyer;
  t.mock.method(authRepository, "findUserByEmail", async () => currentUser as never);
  t.mock.method(authRepository, "createRefreshToken", async () => undefined as never);

  const buyerSession = await authService.loginBuyer({ email: buyer.email, password });
  const buyerClaims = jwt.verify(
    buyerSession.accessToken,
    env.JWT_ACCESS_SECRET
  ) as jwt.JwtPayload;
  assert.equal(buyerClaims.role, "BUYER");
  await assert.rejects(
    authService.loginBuyer({ email: buyer.email, password: "Wrong@12345" }),
    (error: unknown) => error instanceof HttpError && error.status === 401
  );

  await assert.rejects(
    authService.login({ email: buyer.email, password }),
    (error: unknown) => error instanceof HttpError && error.status === 401
  );

  currentUser = seller;
  const sellerSession = await authService.login({ email: seller.email, password });
  const sellerClaims = jwt.verify(
    sellerSession.accessToken,
    env.JWT_ACCESS_SECRET
  ) as jwt.JwtPayload;
  assert.equal(sellerClaims.role, "SELLER");
  await assert.rejects(
    authService.loginBuyer({ email: seller.email, password }),
    (error: unknown) => error instanceof HttpError && error.status === 401
  );

  currentUser = null as never;
  await assert.rejects(
    authService.loginBuyer({ email: "unknown@example.com", password }),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 401 &&
      error.message === "Invalid email or password"
  );
});

test("shared forgot/reset flow supports buyer and seller and invalidates invalid tokens", async (t) => {
  let currentUser = makeUser("BUYER");
  currentUser.email = "buyer@example.com";
  const sentTokens: Array<{ email: string; token: string }> = [];
  const storedTokens: Array<{ userId: string; hash: string }> = [];
  let resetPasswordHash = "";
  let resetSucceeds = true;

  t.mock.method(emailService, "assertConfigured", () => undefined);
  t.mock.method(emailService, "sendPasswordReset", async (email, token) => {
    sentTokens.push({ email, token });
  });
  t.mock.method(authRepository, "findUserByEmail", async () => currentUser as never);
  t.mock.method(authRepository, "createPasswordResetToken", async (userId, hash) => {
    storedTokens.push({ userId, hash });
    return undefined as never;
  });
  t.mock.method(
    authRepository,
    "consumePasswordResetToken",
    async (hash, passwordHash, confirmation) => {
      if (hash === storedTokens[0]?.hash && confirmation === undefined) {
        return "CONFIRMATION_REQUIRED";
      }
      resetPasswordHash = passwordHash;
      return resetSucceeds;
    }
  );

  await authService.forgotPassword({ email: "buyer@example.com" });
  currentUser = makeUser("SELLER");
  currentUser.email = "seller@example.com";
  await authService.forgotPassword({ email: "seller@example.com" });
  assert.equal(sentTokens.length, 2);
  assert.equal(storedTokens.length, 2);
  assert.equal(sentTokens[0].email, "buyer@example.com");
  assert.equal(storedTokens[0].hash, tokenHash(sentTokens[0].token));
  assert.equal(storedTokens[1].hash, tokenHash(sentTokens[1].token));

  await authService.resetPassword({
    token: sentTokens[0].token,
    newPassword: "Changed@12345",
    confirmPassword: "Changed@12345",
  });
  assert.equal(await bcrypt.compare("Changed@12345", resetPasswordHash), true);

  await assert.rejects(
    authService.resetPassword({
      token: sentTokens[0].token,
      newPassword: "Changed@12345",
    }),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 400 &&
      error.message.includes("confirmPassword")
  );

  await authService.resetPassword({
    token: sentTokens[1].token,
    newPassword: "SellerChanged@12345",
  });
  assert.equal(await bcrypt.compare("SellerChanged@12345", resetPasswordHash), true);

  const schemaResult = resetPasswordSchema.safeParse({
    token: sentTokens[1].token,
    newPassword: "Changed@12345",
    confirmPassword: "Mismatch@12345",
  });
  assert.equal(schemaResult.success, false);

  resetSucceeds = false;
  await assert.rejects(
    authService.resetPassword({
      token: sentTokens[1].token,
      newPassword: "Changed@12345",
    }),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 400 &&
      error.message.includes("Invalid or expired")
  );
});

test("seller-only guards reject a BUYER identity", () => {
  const request = { userRole: "BUYER" } as Request;
  let roleError: unknown;
  requireRole("SELLER")(request, {} as Response, (error?: unknown) => {
    roleError = error;
  });
  assert.equal(roleError instanceof HttpError, true);
  assert.equal((roleError as HttpError).status, 403);
});

test("buyer registration response omits password and returns BUYER role", async (t) => {
  const user = makeUser("BUYER");
  t.mock.method(authService, "registerBuyer", async () => ({
    user: { ...user, passwordHash: "secret-hash" },
    accessToken: "access",
    refreshToken: "refresh",
  }) as never);

  let responseBody: unknown;
  const response = {
    status() {
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as Response;
  let controllerError: unknown;
  await authController.registerBuyer(
    { body: testBuyerInput } as Request,
    response,
    (error?: unknown) => {
      controllerError = error;
    }
  );
  assert.equal(controllerError, undefined);
  const body = responseBody as {
    data: { user: Record<string, unknown> };
  };
  assert.equal(body.data.user.role, "BUYER");
  assert.equal(body.data.user.mobileNumber, user.phone);
  assert.equal("password" in body.data.user, false);
  assert.equal("passwordHash" in body.data.user, false);
});
