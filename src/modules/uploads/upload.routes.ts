import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/authenticate";
import { uploadController } from "./upload.controller";
import {
  enforceImageUploadRequestLimit,
  receiveImages,
} from "./upload.middleware";

const router = Router();

/**
 * @openapi
 * /api/v1/uploads/images:
 *   post:
 *     tags: [Uploads]
 *     summary: Upload property images
 *     description: Uploads up to 10 JPEG, JPG, PNG, or WebP images. Each image is limited to 5 MB. Image contents are validated and stored with generated filenames; the returned public URLs can be submitted in a property media array.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [images]
 *             properties:
 *               images:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 10
 *                 items:
 *                   type: string
 *                   format: binary
 *           encoding:
 *             images:
 *               style: form
 *               explode: true
 *     responses:
 *       "200":
 *         description: Images uploaded successfully; returned URLs are publicly accessible.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, message, data]
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: Images uploaded successfully }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     required: [type, url]
 *                     properties:
 *                       type: { type: string, enum: [IMAGE] }
 *                       url:
 *                         type: string
 *                         format: uri
 *                         example: https://realestate.nexovatechzone.com/uploads/properties/example.jpeg
 *       "400":
 *         description: Missing files, wrong multipart field, unsupported content, or invalid image data.
 *       "401": { description: Authentication required or token invalid }
 *       "403": { description: Authenticated user is not a seller }
 *       "413": { description: An image exceeds 5 MB or request exceeds 51 MiB }
 */
router.post(
  "/images",
  authenticate,
  requireRole("SELLER"),
  enforceImageUploadRequestLimit,
  receiveImages,
  uploadController.images
);

export default router;
