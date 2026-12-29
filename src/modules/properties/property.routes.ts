import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/authenticate";
import {
  enforceImageUploadRequestLimit,
  receivePropertyImages,
} from "../uploads/upload.middleware";
import { propertyController } from "./property.controller";

export const publicPropertyRouter = Router();
export const sellerPropertyRouter = Router();

/**
 * @openapi
 * /api/v1/properties:
 *   get:
 *     tags: [Properties]
 *     summary: Search published properties
 *     description: Publicly searches active available listings. All supplied filters are combined. Area values use areaUnit and are converted to square meters.
 *     parameters:
 *       - { in: query, name: location, description: Partial case-insensitive match across address, locality, city, district, state and pincode, schema: { type: string } }
 *       - { in: query, name: categoryName, description: Category name or slug, schema: { type: string } }
 *       - { in: query, name: typeName, description: Property type name or slug, schema: { type: string } }
 *       - { in: query, name: purpose, schema: { type: string, enum: [SALE, RENT, LEASE] } }
 *       - { in: query, name: category, schema: { type: string } }
 *       - { in: query, name: type, schema: { type: string } }
 *       - { in: query, name: country, schema: { type: string } }
 *       - { in: query, name: state, schema: { type: string } }
 *       - { in: query, name: district, schema: { type: string } }
 *       - { in: query, name: city, schema: { type: string } }
 *       - { in: query, name: locality, schema: { type: string } }
 *       - { in: query, name: pincode, schema: { type: string } }
 *       - { in: query, name: minPrice, schema: { type: number } }
 *       - { in: query, name: maxPrice, schema: { type: number } }
 *       - { in: query, name: minArea, schema: { type: number } }
 *       - { in: query, name: maxArea, schema: { type: number } }
 *       - { in: query, name: areaUnit, schema: { type: string, enum: [SQ_METER, SQ_FEET, ACRE, CENT, GROUND, HECTARE] } }
 *       - { in: query, name: bhk, schema: { type: integer } }
 *       - { in: query, name: bedrooms, schema: { type: integer } }
 *       - { in: query, name: bathrooms, schema: { type: integer } }
 *       - { in: query, name: maxPropertyAge, schema: { type: integer } }
 *       - { in: query, name: furnishingStatus, schema: { type: string, enum: [UNFURNISHED, SEMI_FURNISHED, FURNISHED] } }
 *       - { in: query, name: facing, schema: { type: string } }
 *       - { in: query, name: approvalStatus, schema: { type: string } }
 *       - { in: query, name: furnishing, schema: { type: string, enum: [UNFURNISHED, SEMI_FURNISHED, FURNISHED] } }
 *       - { in: query, name: parking, schema: { type: boolean } }
 *       - { in: query, name: amenities, description: Comma-separated amenity names, slugs, or IDs, schema: { type: string } }
 *       - { in: query, name: availability, schema: { type: string, enum: [AVAILABLE, UNDER_OFFER, UNAVAILABLE] } }
 *       - { in: query, name: listedAfter, schema: { type: string, format: date-time } }
 *       - { in: query, name: listedBefore, schema: { type: string, format: date-time } }
 *       - { in: query, name: sortBy, schema: { type: string, enum: [price, createdAt, area] } }
 *       - { in: query, name: sortOrder, schema: { type: string, enum: [asc, desc] } }
 *       - { in: query, name: sort, schema: { type: string, enum: [LATEST, OLDEST, PRICE_ASC, PRICE_DESC, AREA_ASC, AREA_DESC] } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses:
 *       "200":
 *         description: Matching properties and pagination metadata
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               message: Properties retrieved
 *               data:
 *                 properties:
 *                   - id: 8c623f9c-d9a4-4c7a-8eeb-0d452d070e28
 *                     title: Spacious apartment in Ranipet
 *                     description: An apartment close to local amenities.
 *                     category: { slug: residential, name: Residential }
 *                     propertyType: { slug: apartment, name: Apartment }
 *                     purpose: SALE
 *                     area: { value: 1250, unit: SQ_FEET, squareMeters: 116.13 }
 *                     pricing: { amount: 4200000, currency: INR, negotiable: false, rentPeriod: null, deposit: null }
 *                     location: { address: 10 Main Road, city: Ranipet, district: Ranipet, state: Tamil Nadu, pincode: "632401" }
 *                     details: { kind: apartment, values: { bhk: 2 } }
 *                     amenities: []
 *                     media: []
 *                     seller: { name: Seller }
 *                     createdAt: "2026-12-10T10:00:00.000Z"
 *               meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
 *       "400": { description: Invalid search filter, range, sorting, or pagination value }
 */
publicPropertyRouter.get("/", propertyController.search);

/**
 * @openapi
 * /api/v1/properties/search:
 *   get:
 *     tags: [Properties]
 *     summary: Search published properties
 *     description: Public alias for GET /api/v1/properties. Supports the same combined filters, sorting, and pagination.
 *     parameters:
 *       - { in: query, name: location, description: Partial case-insensitive match across address, locality, city, district, state and pincode, schema: { type: string } }
 *       - { in: query, name: categoryName, description: Category name or slug, schema: { type: string } }
 *       - { in: query, name: typeName, description: Property type name or slug, schema: { type: string } }
 *       - { in: query, name: purpose, schema: { type: string, enum: [SALE, RENT, LEASE] } }
 *       - { in: query, name: country, schema: { type: string } }
 *       - { in: query, name: state, schema: { type: string } }
 *       - { in: query, name: district, schema: { type: string } }
 *       - { in: query, name: city, schema: { type: string } }
 *       - { in: query, name: locality, schema: { type: string } }
 *       - { in: query, name: pincode, schema: { type: string } }
 *       - { in: query, name: minPrice, schema: { type: number, minimum: 0 } }
 *       - { in: query, name: maxPrice, schema: { type: number, minimum: 0 } }
 *       - { in: query, name: bhk, schema: { type: integer, minimum: 0, maximum: 20 } }
 *       - { in: query, name: bedrooms, schema: { type: integer, minimum: 0, maximum: 50 } }
 *       - { in: query, name: bathrooms, schema: { type: integer, minimum: 0, maximum: 20 } }
 *       - { in: query, name: furnishingStatus, schema: { type: string, enum: [UNFURNISHED, SEMI_FURNISHED, FURNISHED] } }
 *       - { in: query, name: furnishing, schema: { type: string, enum: [UNFURNISHED, SEMI_FURNISHED, FURNISHED] } }
 *       - { in: query, name: maxPropertyAge, schema: { type: integer, minimum: 0, maximum: 300 } }
 *       - { in: query, name: facing, schema: { type: string } }
 *       - { in: query, name: approvalStatus, schema: { type: string } }
 *       - { in: query, name: parking, schema: { type: boolean } }
 *       - { in: query, name: minArea, schema: { type: number, minimum: 0 } }
 *       - { in: query, name: maxArea, schema: { type: number, minimum: 0 } }
 *       - { in: query, name: areaUnit, schema: { type: string, enum: [SQ_METER, SQ_FEET, ACRE, CENT, GROUND, HECTARE] } }
 *       - { in: query, name: availability, schema: { type: string, enum: [AVAILABLE, UNDER_OFFER, UNAVAILABLE] } }
 *       - { in: query, name: listedAfter, schema: { type: string, format: date-time } }
 *       - { in: query, name: listedBefore, schema: { type: string, format: date-time } }
 *       - { in: query, name: amenities, description: Comma-separated amenity names, slugs, or IDs, schema: { type: string } }
 *       - { in: query, name: sort, schema: { type: string, enum: [LATEST, OLDEST, PRICE_ASC, PRICE_DESC, AREA_ASC, AREA_DESC] } }
 *       - { in: query, name: sortBy, schema: { type: string, enum: [price, createdAt, area] } }
 *       - { in: query, name: sortOrder, schema: { type: string, enum: [asc, desc] } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses:
 *       "200":
 *         description: Matching properties and pagination metadata
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               message: Properties retrieved
 *               data:
 *                 properties: []
 *               meta: { page: 1, limit: 20, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false }
 *       "400": { description: Invalid search filter, range, sorting, or pagination value }
 */
publicPropertyRouter.get("/search", propertyController.search);

/**
 * @openapi
 * /api/v1/properties/filters:
 *   get:
 *     tags: [Properties]
 *     summary: Get dynamic property filter options
 *     parameters:
 *       - { in: query, name: transactionType, schema: { type: string, enum: [BUY, RENT, LEASE] } }
 *       - { in: query, name: categoryId, schema: { type: integer } }
 *       - { in: query, name: categoryName, schema: { type: string } }
 *       - { in: query, name: city, schema: { type: string } }
 *       - { in: query, name: locality, schema: { type: string } }
 *     responses:
 *       "200": { description: Available categories, types, amenities, ranges and category filters }
 */
publicPropertyRouter.get("/filters", propertyController.filters);

/**
 * @openapi
 * /api/v1/properties/search/facets:
 *   get:
 *     tags: [Properties]
 *     summary: Get dynamic search facet counts
 *     parameters:
 *       - { in: query, name: keyword, schema: { type: string } }
 *       - { in: query, name: transactionType, schema: { type: string, enum: [BUY, RENT, LEASE] } }
 *       - { in: query, name: categoryName, schema: { type: string } }
 *       - { in: query, name: city, schema: { type: string } }
 *     responses:
 *       "200": { description: Counts by category, type, transaction, location and amenities }
 */
publicPropertyRouter.get("/search/facets", propertyController.facets);

/**
 * @openapi
 * /api/v1/properties/search/suggestions:
 *   get:
 *     tags: [Properties]
 *     summary: Get property search suggestions
 *     parameters:
 *       - { in: query, name: q, required: true, schema: { type: string, minLength: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50, default: 10 } }
 *     responses:
 *       "200": { description: Relevant category, type, city and locality suggestions }
 */
publicPropertyRouter.get("/search/suggestions", propertyController.suggestions);

/**
 * @openapi
 * /api/v1/properties/nearby:
 *   get:
 *     tags: [Properties]
 *     summary: Search nearby properties by coordinates
 *     parameters:
 *       - { in: query, name: latitude, required: true, schema: { type: number, minimum: -90, maximum: 90 } }
 *       - { in: query, name: longitude, required: true, schema: { type: number, minimum: -180, maximum: 180 } }
 *       - { in: query, name: radius, schema: { type: number, minimum: 0.1, maximum: 500, default: 10, description: Radius in kilometres } }
 *       - { in: query, name: transactionType, schema: { type: string, enum: [BUY, RENT, LEASE] } }
 *       - { in: query, name: categoryName, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100, default: 20 } }
 *     responses:
 *       "200": { description: Nearby properties sorted by distance }
 *       "400": { description: Invalid nearby search parameters }
 */
publicPropertyRouter.get("/nearby", propertyController.nearby);

/**
 * @openapi
 * /api/v1/properties/latest:
 *   get:
 *     tags: [Properties]
 *     summary: Get the latest active and available listings
 *     parameters:
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100 } }
 *     responses:
 *       "200": { description: Latest published properties with pagination metadata }
 */
publicPropertyRouter.get("/latest", propertyController.latest);

/**
 * @openapi
 * /api/v1/properties/categories:
 *   get:
 *     tags: [Properties]
 *     summary: List property categories and types
 *     responses:
 *       "200": { description: Categories with their property types }
 */
publicPropertyRouter.get("/categories", propertyController.listCategories);

/**
 * @openapi
 * /api/v1/properties/{id}:
 *   get:
 *     tags: [Properties]
 *     summary: Get a published property and public seller name
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       "200": { description: Property details, media, location and public seller name }
 *       "404": { description: Published property not found }
 */
publicPropertyRouter.get("/:id", propertyController.getPublic);

sellerPropertyRouter.use(authenticate, requireRole("SELLER"));

/**
 * @openapi
 * /api/v1/seller/properties:
 *   get:
 *     tags: [Properties]
 *     summary: List the authenticated seller's properties
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - { in: query, name: includeArchived, schema: { type: boolean } }
 *     responses:
 *       "200": { description: Seller-owned properties }
 */
sellerPropertyRouter.get("/", propertyController.listOwned);

/**
 * @openapi
 * /api/v1/seller/properties:
 *   post:
 *     tags: [Properties]
 *     summary: Create a property listing or draft
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             description: Send location, details, amenities, and media as JSON strings. The images field accepts local files; media is an optional JSON array of external media URLs.
 *             required: [categoryName, typeName, title, description, purpose, areaValue, areaUnit, price, location]
 *             properties:
 *               categoryName: { type: string, description: Category name, such as Residential }
 *               typeName: { type: string, description: Property type name, such as Apartment }
 *               slug: { type: string }
 *               title: { type: string }
 *               description: { type: string }
 *               purpose: { type: string, enum: [SALE, RENT, LEASE] }
 *               availability: { type: string, enum: [AVAILABLE, UNDER_OFFER, UNAVAILABLE] }
 *               possessionStatus: { type: string, enum: [READY_TO_MOVE, UNDER_CONSTRUCTION, IMMEDIATE] }
 *               verificationStatus: { type: string, enum: [UNVERIFIED, PENDING, VERIFIED] }
 *               ownershipType: { type: string, enum: [FREEHOLD, LEASEHOLD, CO_OPERATIVE, POWER_OF_ATTORNEY] }
 *               areaValue: { type: number }
 *               areaUnit: { type: string, enum: [SQ_METER, SQ_FEET, ACRE, CENT, GROUND, HECTARE] }
 *               price: { type: number }
 *               currency: { type: string, default: INR }
 *               priceNegotiable: { type: boolean, default: false }
 *               rentPeriod: { type: string, nullable: true, enum: [DAILY, WEEKLY, MONTHLY, YEARLY], description: Required for RENT; optional for LEASE; omit, leave empty, or set null for SALE }
 *               deposit: { type: number, minimum: 0, description: Optional; an empty field is treated as omitted }
 *               publish: { type: boolean }
 *               location: { type: string, description: JSON object string containing address, district, pincode, state, city, and optional locality/country/coordinates, example: '{"address":"10 Main Road","district":"Ranipet","pincode":"632401","state":"Tamil Nadu","city":"Ranipet"}' }
 *               details: { type: string, description: Optional JSON object string of type-specific details; blank input or an empty object means no details, example: '{"bhk":2,"bedrooms":2,"bathrooms":2}' }
 *               amenities: { type: string, description: Optional JSON array string containing amenity IDs, slugs or names; blank input or an empty object means no amenities, example: '["balcony","gym"]' }
 *               media: { type: string, description: Optional JSON array string of external media objects; preserves Google image URL support, example: '[{"type":"IMAGE","url":"https://images.example.com/property.jpg"}]' }
 *               images:
 *                 type: array
 *                 description: Optional local property image files; up to 10 files, 5 MiB each.
 *                 items:
 *                   type: string
 *                   format: binary
 *           encoding:
 *             images:
 *               style: form
 *               explode: true
 *     responses:
 *       "201": { description: Property created as draft or published listing }
 *       "400": { description: Invalid property data or unknown amenity catalog entry }
 *       "401": { description: Authentication required }
 *       "413": { description: An image exceeds 5 MB, a multipart field exceeds 128 KB, or the request exceeds 51 MiB }
 */
sellerPropertyRouter.post(
  "/",
  enforceImageUploadRequestLimit,
  receivePropertyImages,
  propertyController.create
);
sellerPropertyRouter.get("/:id", propertyController.getOwned);

/**
 * @openapi
 * /api/v1/seller/properties/{id}:
 *   get:
 *     tags: [Properties]
 *     summary: Get an owned property
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       "200": { description: Owned property and current listing status }
 *       "404": { description: Property not found or not owned by seller }
 *   patch:
 *     tags: [Properties]
 *     summary: Update an owned property
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               slug: { type: string }
 *               title: { type: string }
 *               description: { type: string }
 *               purpose: { type: string, enum: [SALE, RENT, LEASE] }
 *               availability: { type: string, enum: [AVAILABLE, UNDER_OFFER, UNAVAILABLE] }
 *               possessionStatus: { type: string, enum: [READY_TO_MOVE, UNDER_CONSTRUCTION, IMMEDIATE] }
 *               verificationStatus: { type: string, enum: [UNVERIFIED, PENDING, VERIFIED] }
 *               ownershipType: { type: string, enum: [FREEHOLD, LEASEHOLD, CO_OPERATIVE, POWER_OF_ATTORNEY] }
 *               areaValue: { type: number }
 *               areaUnit: { type: string, enum: [SQ_METER, SQ_FEET, ACRE, CENT, GROUND, HECTARE] }
 *               price: { type: number }
 *               currency: { type: string }
 *               priceNegotiable: { type: boolean }
 *               rentPeriod: { type: string, nullable: true, enum: [DAILY, WEEKLY, MONTHLY, YEARLY], description: Required when setting purpose to RENT; empty is treated as omitted }
 *               deposit: { type: number, minimum: 0, description: Optional; an empty field is treated as omitted }
 *               location: { type: string, description: JSON object string }
 *               details: { type: string, description: Optional JSON object string; blank input or an empty object means no details }
 *               amenities: { type: string, description: Optional JSON array string; blank input or an empty object means no amenities }
 *               media: { type: string, description: Optional JSON array string of the media list to retain; omit to keep current images when adding files }
 *               images:
 *                 type: array
 *                 description: Optional new local images, up to 10 files at 5 MiB each. When media is omitted, current images are retained.
 *                 items: { type: string, format: binary }
 *           encoding:
 *             images:
 *               style: form
 *               explode: true
 *     responses:
 *       "200": { description: Property updated }
 *       "400": { description: Invalid property data or unknown amenity catalog entry }
 *       "404": { description: Property not found or not owned by seller }
 *   delete:
 *     tags: [Properties]
 *     summary: Archive an owned property
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     responses:
 *       "200": { description: Property archived }
 *       "404": { description: Property not found or not owned by seller }
 */
sellerPropertyRouter.patch(
  "/:id",
  enforceImageUploadRequestLimit,
  receivePropertyImages,
  propertyController.update
);

/**
 * @openapi
 * /api/v1/seller/properties/{id}/listing-status:
 *   patch:
 *     tags: [Properties]
 *     summary: Publish, pause, reactivate, or mark a listing as completed
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer, minimum: 1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [PUBLISHED, PAUSED, SOLD, RENTED, LEASED] }
 *     responses:
 *       "200": { description: Listing status updated and recorded in status history }
 *       "409": { description: Invalid listing status transition }
 */
sellerPropertyRouter.patch("/:id/listing-status", propertyController.updateListingStatus);
sellerPropertyRouter.delete("/:id", propertyController.archive);
