import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { userController } from "./user.controller";

const router = Router();

router.use(authenticate);

/**
 * @openapi
 * /api/v1/users/me:
 *   get:
 *     tags: [Users]
 *     summary: Get the authenticated user's profile
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       "200": { description: User profile without authentication secrets, including role }
 *       "401": { description: Authentication required }
 *   patch:
 *     tags: [Users]
 *     summary: Update the authenticated user's profile
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               address: { type: string }
 *               state: { type: string }
 *               district: { type: string }
 *               city: { type: string }
 *               pincode: { type: string }
 *               profileImageUrl: { type: string, nullable: true }
 *     responses:
 *       "200": { description: Updated user profile }
 */
router.get("/me", userController.getProfile);
router.patch("/me", userController.updateProfile);

/**
 * @openapi
 * /api/v1/users/me/contact:
 *   patch:
 *     tags: [Users]
 *     summary: Change the user's email or phone
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string }
 *     responses:
 *       "200": { description: Contact details updated }
 *       "409": { description: Email or phone already registered }
 */
router.patch("/me/contact", userController.updateContact);

/**
 * @openapi
 * /api/v1/users/me/password:
 *   patch:
 *     tags: [Users]
 *     summary: Change the user's password and revoke existing sessions
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       "200": { description: Password changed; caller must sign in again }
 *       "401": { description: Current password is incorrect }
 */
router.patch("/me/password", userController.changePassword);

/**
 * @openapi
 * /api/v1/users/me:
 *   delete:
 *     tags: [Users]
 *     summary: Deactivate the user's account
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             properties:
 *               password: { type: string }
 *     responses:
 *       "200": { description: Account deactivated; active sessions revoked }
 */
router.delete("/me", userController.deactivateAccount);

export default router;
