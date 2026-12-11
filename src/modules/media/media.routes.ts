import { Router } from "express";
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from "../../middleware/authenticate";
import { mediaController } from "./media.controller";
import {
  enforceUploadRequestLimit,
  receivePropertyMedia,
} from "./media-upload.middleware";

export const publicMediaRouter = Router();
export const sellerMediaRouter = Router();

/**
 * @openapi
 * /api/v1/media/{mediaId}:
 *   get:
 *     tags: [Media]
 *     summary: Retrieve uploaded property media
 *     description: Publicly available for published properties; authenticated owners can preview their own unpublished media.
 *     parameters:
 *       - in: path
 *         name: mediaId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       "200": { description: Image or video bytes }
 *       "404": { description: Media not found or not publicly available }
 */
publicMediaRouter.get("/:mediaId", optionalAuthenticate, mediaController.read);

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/media:
 *   post:
 *     tags: [Media]
 *     summary: Upload one property image or video
 *     description: Local development storage; supports one JPEG, PNG, WebP, MP4, or WebM file per request, limited to 100 MiB per request. A property may have at most 30 media items.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: propertyId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file: { type: string, format: binary }
 *               altText: { type: string, maxLength: 200 }
 *     responses:
 *       "201": { description: Uploaded media metadata and URL }
 *       "400": { description: Invalid or unsupported media file }
 *       "401": { description: Authentication required }
 *       "404": { description: Property not found or not owned by seller }
 *       "409": { description: Property has reached its media limit }
 *       "413": { description: Upload request exceeds 100 MiB }
 */
sellerMediaRouter.post(
  "/properties/:propertyId/media",
  authenticate,
  requireRole("SELLER"),
  mediaController.authorizeProperty,
  enforceUploadRequestLimit,
  receivePropertyMedia,
  mediaController.upload
);

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/media/{mediaId}/primary:
 *   patch:
 *     tags: [Media]
 *     summary: Set a property image as primary
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: path, name: propertyId, required: true, schema: { type: string, format: uuid } }
 *       - { in: path, name: mediaId, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       "200": { description: Image moved to first position and marked primary }
 *       "401": { description: Authentication required }
 *       "404": { description: Property or media not found }
 */
sellerMediaRouter.patch(
  "/properties/:propertyId/media/:mediaId/primary",
  authenticate,
  requireRole("SELLER"),
  mediaController.setPrimary
);

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/media/{mediaId}:
 *   delete:
 *     tags: [Media]
 *     summary: Delete a property image or video
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: path, name: propertyId, required: true, schema: { type: string, format: uuid } }
 *       - { in: path, name: mediaId, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       "200": { description: Media and its local file deleted }
 *       "401": { description: Authentication required }
 *       "404": { description: Property or media not found }
 */
sellerMediaRouter.delete(
  "/properties/:propertyId/media/:mediaId",
  authenticate,
  requireRole("SELLER"),
  mediaController.delete
);
