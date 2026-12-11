import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import {
  loginLimiter,
  passwordRecoveryLimiter,
  registrationLimiter,
} from "../../middleware/rate-limit";
import { authController } from "./auth.controller";

const router = Router();

/**
 * @openapi
 * /api/v1/auth/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Register a seller account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, address, state, district, city, pincode]
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 120 }
 *               email: { type: string, format: email }
 *               phone: { type: string }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *               address: { type: string }
 *               state: { type: string }
 *               district: { type: string }
 *               city: { type: string }
 *               pincode: { type: string }
 *     responses:
 *       "201": { description: Account created }
 *       "409": { description: Email or phone already registered }
 */
router.post("/register", registrationLimiter, authController.register);

/**
 * @openapi
 * /api/v1/auth/buyer/register:
 *   post:
 *     tags: [Authentication]
 *     summary: Register a buyer account
 *     description: Creates an active BUYER account. Email and mobile number must be unique; the password must contain 8-72 characters and match confirmPassword.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, mobileNumber, password, confirmPassword]
 *             properties:
 *               name: { type: string, minLength: 2, maxLength: 120 }
 *               email: { type: string, format: email }
 *               mobileNumber: { type: string, description: "8-20 digits, spaces, parentheses, hyphens, and optional leading +" }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *               confirmPassword: { type: string, minLength: 8, maxLength: 72 }
 *           example:
 *             name: Santhosh Kumar
 *             email: santhosh@example.com
 *             mobileNumber: "9876543210"
 *             password: Test@12345
 *             confirmPassword: Test@12345
 *     responses:
 *       "201":
 *         description: Buyer created; password is never returned
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               message: Buyer registration successful
 *               data:
 *                 user: { id: "buyer-user-id", name: Santhosh Kumar, email: santhosh@example.com, mobileNumber: "9876543210", role: BUYER }
 *                 accessToken: "generated-jwt-token"
 *                 refreshToken: "generated-refresh-token"
 *       "400": { description: Invalid fields or passwords do not match }
 *       "409": { description: Email or mobile number already registered }
 *       "429": { description: Too many registration attempts }
 */
router.post(
  "/buyer/register",
  registrationLimiter,
  authController.registerBuyer
);

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Log in with email and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       "200": { description: User and access/refresh tokens }
 *       "401": { description: Invalid credentials }
 */
router.post("/login", loginLimiter, authController.login);

/**
 * @openapi
 * /api/v1/auth/buyer/login:
 *   post:
 *     tags: [Authentication]
 *     summary: Log in to a buyer account
 *     description: Only active BUYER accounts can use this endpoint. Seller accounts are rejected with the same generic invalid-credentials response.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *           example:
 *             email: santhosh@example.com
 *             password: Test@12345
 *     responses:
 *       "200":
 *         description: Buyer and access/refresh tokens
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               message: Buyer login successful
 *               data:
 *                 user: { id: "buyer-user-id", name: Santhosh Kumar, email: santhosh@example.com, mobileNumber: "9876543210", role: BUYER }
 *                 accessToken: "generated-jwt-token"
 *                 refreshToken: "generated-refresh-token"
 *       "400": { description: Invalid request fields }
 *       "401": { description: Invalid email or password }
 *       "429": { description: Too many login attempts }
 */
router.post("/buyer/login", loginLimiter, authController.loginBuyer);

/**
 * @openapi
 * /api/v1/auth/forgot-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Send a password reset link
 *     description: Supports both seller and buyer accounts. Uses a generic response to avoid confirming whether an email is registered. Requires SMTP configuration.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       "202": { description: Reset request accepted }
 *       "429": { description: Too many recovery requests }
 *       "503": { description: SMTP delivery is unavailable }
 */
router.post(
  "/forgot-password",
  passwordRecoveryLimiter,
  authController.forgotPassword
);

/**
 * @openapi
 * /api/v1/auth/reset-password:
 *   post:
 *     tags: [Authentication]
 *     summary: Reset the password using a one-time token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, newPassword]
 *             properties:
 *               token: { type: string }
 *               newPassword: { type: string, minLength: 8, maxLength: 72 }
 *               confirmPassword: { type: string, minLength: 8, maxLength: 72, description: Required for buyer reset; optional for legacy seller requests; if supplied, must match newPassword }
 *           example:
 *             token: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
 *             newPassword: "NewTest@12345"
 *             confirmPassword: "NewTest@12345"
 *     responses:
 *       "200": { description: Password changed and existing sessions revoked }
 *       "400": { description: Token is invalid or expired }
 *       "429": { description: Too many reset attempts }
 */
router.post(
  "/reset-password",
  passwordRecoveryLimiter,
  authController.resetPassword
);

/**
 * @openapi
 * /api/v1/auth/refresh:
 *   post:
 *     tags: [Authentication]
 *     summary: Rotate a refresh token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       "200": { description: New access and refresh tokens }
 *       "401": { description: Invalid or expired refresh token }
 */
router.post("/refresh", authController.refresh);

/**
 * @openapi
 * /api/v1/auth/logout:
 *   post:
 *     tags: [Authentication]
 *     summary: Revoke a refresh token
 *     responses:
 *       "200": { description: Refresh token revoked }
 */
router.post("/logout", authController.logout);

/**
 * @openapi
 * /api/v1/auth/me:
 *   get:
 *     tags: [Authentication]
 *     summary: Get the authenticated account profile
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       "200": { description: Authenticated user account profile, including BUYER or SELLER role }
 *       "401": { description: Authentication required }
 */
router.get("/me", authenticate, authController.me);

export default router;