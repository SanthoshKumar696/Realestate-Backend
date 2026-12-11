import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/authenticate";
import { documentController } from "./document.controller";
import {
  enforceDocumentRequestLimit,
  receivePropertyDocument,
} from "./document-upload.middleware";

const router = Router();

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/documents:
 *   get:
 *     tags: [Documents]
 *     summary: List private documents for an owned property
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: propertyId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       "200": { description: Owner-only document metadata and authenticated content URLs }
 *       "401": { description: Authentication required }
 *       "404": { description: Property not found or not owned by seller }
 *   post:
 *     tags: [Documents]
 *     summary: Upload a private property document
 *     description: Stores documents separately from public property media; only PDF, JPEG, and PNG files are accepted, up to 20 MiB per request and 20 documents per property.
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
 *             required: [file, documentType]
 *             properties:
 *               file: { type: string, format: binary }
 *               documentType:
 *                 type: string
 *                 enum: [TITLE_DEED, TAX_RECEIPT, APPROVAL, NO_OBJECTION_CERTIFICATE, ENCUMBRANCE_CERTIFICATE, FLOOR_PLAN, OTHER]
 *     responses:
 *       "201": { description: Private document metadata }
 *       "400": { description: Invalid or unsupported document file or type }
 *       "401": { description: Authentication required }
 *       "404": { description: Property not found or not owned by seller }
 *       "409": { description: Property has reached its document limit }
 *       "413": { description: Request exceeds 20 MiB }
 */
router.get(
  "/properties/:propertyId/documents",
  authenticate,
  requireRole("SELLER"),
  documentController.list
);
router.post(
  "/properties/:propertyId/documents",
  authenticate,
  requireRole("SELLER"),
  documentController.authorizeProperty,
  enforceDocumentRequestLimit,
  receivePropertyDocument,
  documentController.upload
);

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/documents/{documentId}/content:
 *   get:
 *     tags: [Documents]
 *     summary: Download a private property document
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: path, name: propertyId, required: true, schema: { type: string, format: uuid } }
 *       - { in: path, name: documentId, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       "200": { description: Private document bytes }
 *       "401": { description: Authentication required }
 *       "404": { description: Document not found or not owned by seller }
 */
router.get(
  "/properties/:propertyId/documents/:documentId/content",
  authenticate,
  requireRole("SELLER"),
  documentController.content
);

/**
 * @openapi
 * /api/v1/seller/properties/{propertyId}/documents/{documentId}:
 *   delete:
 *     tags: [Documents]
 *     summary: Delete a private property document
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: path, name: propertyId, required: true, schema: { type: string, format: uuid } }
 *       - { in: path, name: documentId, required: true, schema: { type: string, format: uuid } }
 *     responses:
 *       "200": { description: Document metadata and local file deleted }
 *       "401": { description: Authentication required }
 *       "404": { description: Document not found or not owned by seller }
 */
router.delete(
  "/properties/:propertyId/documents/:documentId",
  authenticate,
  requireRole("SELLER"),
  documentController.delete
);

export default router;
