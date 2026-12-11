import { Router } from "express";
import { amenityController } from "./amenity.controller";

const router = Router();

/**
 * @openapi
 * /api/v1/amenities:
 *   get:
 *     tags: [Amenities]
 *     summary: List active property amenities
 *     description: Returns catalog entries sellers can select when creating or updating a listing.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string, minLength: 1, maxLength: 100 }
 *         description: Case-insensitive substring match against amenity names
 *     responses:
 *       "200": { description: Active amenities ordered by name }
 *       "400": { description: Invalid search query }
 */
router.get("/", amenityController.list);

export default router;
