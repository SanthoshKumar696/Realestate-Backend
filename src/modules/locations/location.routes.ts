import { Router } from "express";
import { locationController } from "./location.controller";

const router = Router();

/**
 * @openapi
 * /api/v1/locations/suggest:
 *   get:
 *     tags: [Locations]
 *     summary: Suggest locations from active public listings
 *     description: Suggestions are derived from currently available, published property listings; this endpoint does not rely on an external places provider or a complete geography dataset.
 *     parameters:
 *       - in: query
 *         name: field
 *         required: true
 *         schema: { type: string, enum: [country, state, district, city, locality, pincode] }
 *       - in: query
 *         name: query
 *         schema: { type: string, maxLength: 120 }
 *         description: Case-insensitive partial match; digits only for pincode
 *       - { in: query, name: country, schema: { type: string } }
 *       - { in: query, name: state, schema: { type: string } }
 *       - { in: query, name: district, schema: { type: string } }
 *       - { in: query, name: city, schema: { type: string } }
 *       - { in: query, name: locality, schema: { type: string } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50 } }
 *     responses:
 *       "200": { description: Distinct matching location suggestions }
 *       "400": { description: Invalid location query }
 */
router.get("/suggest", locationController.suggest);

export default router;
