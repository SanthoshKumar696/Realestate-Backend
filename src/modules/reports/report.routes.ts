import { Router } from "express";
import { propertyReportLimiter } from "../../middleware/rate-limit";
import { reportController } from "./report.controller";

const router = Router();

/**
 * @openapi
 * /api/v1/properties/{propertyId}/reports:
 *   post:
 *     tags: [Properties]
 *     summary: Report a publicly listed property
 *     description: Public and unauthenticated. Reports are stored as pending for later review. Limit five submissions per IP per 15 minutes.
 *     parameters:
 *       - in: path
 *         name: propertyId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason:
 *                 type: string
 *                 enum: [INACCURATE_INFORMATION, SUSPECTED_FRAUD, DUPLICATE_LISTING, INAPPROPRIATE_CONTENT, PROPERTY_UNAVAILABLE, OTHER]
 *               details: { type: string, maxLength: 2000 }
 *               reporterEmail: { type: string, format: email, maxLength: 320, description: Optional contact address for follow-up; never returned by public APIs }
 *     responses:
 *       "201": { description: Report accepted for review }
 *       "400": { description: Invalid report data }
 *       "404": { description: Public property not found }
 *       "429": { description: Report submission rate limit exceeded }
 */
router.post("/:propertyId/reports", propertyReportLimiter, reportController.create);

export default router;
