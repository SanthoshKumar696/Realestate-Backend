# New Property (Add Property) Test Report

**Date:** 2026-11-28  
**Backend:** `http://localhost:5000`  
**Create endpoint:** `POST /api/v1/seller/properties`  
**Update endpoint:** `PATCH /api/v1/seller/properties/{id}`  
**Category/type endpoint:** `GET /api/v1/properties/categories`

## Result Summary

| Result | Count |
|---|---:|
| Authenticated API test checks | 21 passed |
| Focused validation/conversion regression tests | 5 passed |
| Total tests | 26 |
| Passed | 26 |
| Failed | 0 |

Build, type-check, Prisma migration status, and database checks also passed.

## Authenticated Seller

- **Seller user ID:** `ab0b94e0-3b44-4bf3-b579-20325bb6132b`
- Logged in to an existing active test seller account through `/api/v1/auth/login`.
- Confirmed the same identity from `/api/v1/auth/me` before creating properties.
- All create/update requests used the real login-issued bearer token. No user ID was supplied by the test payload.
- The test created 19 property records during its final API run, verified them in PostgreSQL, and archived them afterward so no new test drafts remain active.

## Property Types Tested

The category API and create endpoint were exercised for every seeded subtype:

| Category | Property type | Result |
|---|---|---|
| Residential | Apartment | PASS |
| Residential | Flat | PASS |
| Residential | Independent House | PASS |
| Residential | Villa | PASS |
| Residential | Duplex | PASS |
| Land | Residential Plot | PASS |
| Land | Approved Plot | PASS |
| Land | Unapproved Plot | PASS |
| Land | Agricultural Land | PASS |
| Land | Farm Land | PASS |
| Commercial | Shop | PASS |
| Commercial | Office | PASS |
| Commercial | Showroom | PASS |
| Commercial | Commercial Building | PASS |
| Industrial | Factory | PASS |
| Industrial | Warehouse | PASS |
| Industrial | Industrial Building | PASS |
| Industrial | Industrial Land | PASS |

## Required and Optional Fields

### Required on create

- `categorySlug`
- `typeSlug`
- `title` (5–180 characters)
- `description` (20–10,000 characters)
- `purpose` (`SALE`, `RENT`, or `LEASE`)
- `areaValue` (finite positive number)
- `areaUnit` (`SQ_METER`, `SQ_FEET`, `ACRE`, `CENT`, or `HECTARE`)
- `price` (finite positive number)
- `location` with:
  - `address`
  - `state`
  - `district`
  - `city`
  - `locality`
  - `pincode` (5–10 digits)

The category and type must be a valid pair in the catalog.

### Optional

- `details`: all type-specific detail properties are optional; unknown fields for the chosen category/type are rejected.
- `amenities`: defaults to an empty list.
- `media`: defaults to an empty list. Images are not required at create time and may be uploaded later.
- `rentPeriod`: optional (`DAILY`, `WEEKLY`, `MONTHLY`, `YEARLY`) for `RENT` or `LEASE`.
- `deposit`: optional non-negative amount.
- `priceNegotiable`: defaults to `false`.
- `currency`: defaults to `INR`.
- `availability`: defaults to `AVAILABLE`.
- `publish`: defaults to `false`.
- Location `country` defaults to `India`; latitude and longitude are optional and range-validated.

## Test Payloads

Every successful create used the shared required shape below (with the category, type, and values in the table):

```json
{
  "categorySlug": "residential",
  "typeSlug": "apartment",
  "title": "NP-run Apartment",
  "description": "Verified Add Property API payload with a complete address and pricing information.",
  "purpose": "SALE",
  "areaValue": 1250,
  "areaUnit": "SQ_FEET",
  "price": 12000000,
  "priceNegotiable": true,
  "location": {
    "address": "12 Property Test Road",
    "state": "Karnataka",
    "district": "Bengaluru Urban",
    "city": "Bengaluru",
    "locality": "API Test Locality",
    "pincode": "560066",
    "latitude": 12.9698,
    "longitude": 77.7499
  },
  "details": {},
  "amenities": [],
  "publish": false
}
```

The run-specific title prefix was generated uniquely. Representative per-type payload values:

| Type | Area and price/purpose | Type-specific `details` supplied |
|---|---|---|
| Apartment | 1,250 SQ_FEET; INR 12,000,000 SALE | `bhk: 3`, 3 bedrooms, 2 bathrooms, 1 balcony, floor 4/12, carpet 92.9 m², built-up 116.1 m², semi-furnished, 1 parking, building age 5, lift, East facing, apartment name |
| Independent House | 120 SQ_METER; INR 28,000 RENT; MONTHLY; deposit INR 250,000 | 4 BHK, 4 bedrooms, 3 bathrooms, 2 floors, plot 185.8 m², built-up 232.3 m², 2 parking, construction year 2018, furnished, municipal water, North facing, boundary wall |
| Villa | 120 SQ_METER; INR 12,000,000 SALE | 4 BHK, 4 bedrooms/bathrooms, 2 floors, plot 450 m², built-up 280 m², 2 parking, construction year 2020, furnished, borewell, South facing, boundary wall |
| Residential Plot | 25 CENT; INR 12,000,000 SALE | Length 30 m, width 15 m, survey number, layout, 9 m road, East facing, corner plot, approval, water/electricity |
| Agricultural Land | 2.5 ACRE; INR 12,000,000 SALE | Survey number, red-loam soil, borewell, drip irrigation, electricity, road access, mango/coconut crops, agricultural classification |
| Farm Land | 10,890 SQ_FEET; INR 12,000,000 SALE | Survey number and soil type |
| Commercial Shop | 120 SQ_METER; INR 12,000,000 SALE | Shop, 65 m² carpet, 80 m² built-up, ground floor, 5 floors total, 2 parking, unfurnished, washroom, 15 kW, retail use |
| Industrial Building | 120 SQ_METER; INR 12,000,000 SALE | Land 1,200 m², built-up 800 m², 150 kW, truck access, loading, 8 m ceiling, 12 m road, water, manufacturing usage |
| Industrial Land | 1 HECTARE; INR 12,000,000 LEASE; YEARLY; deposit INR 600,000 | Empty optional details accepted |
| Other catalog types | 120 SQ_METER; INR 12,000,000 SALE | Empty optional details accepted for Flat, Duplex, Approved/Unapproved Plot, Office, Showroom, Commercial Building, Factory, and Warehouse |

## API and Database Results

| Area | Result |
|---|---|
| Existing seller login and `/auth/me` identity confirmation | PASS |
| Category/type catalog includes all requested slugs | PASS |
| Create property for all 18 catalog type slugs | PASS |
| Correct category/type and type-specific response mapping | PASS |
| Property owner is the authenticated seller ID | PASS |
| Price, negotiability, rent period, and deposit create/update | PASS |
| Area value/unit and converted square meters | PASS |
| Location and optional coordinates | PASS |
| Type-specific detail fields and amenities | PASS |
| Omitted images and optional detail fields | PASS |
| Update title, description, price, area/unit, location, details, amenities | PASS |
| Partial detail update preserves previously saved fields | PASS |
| PostgreSQL rows and related pricing/location/listing/detail rows | PASS |
| No duplicate rows from invalid create requests | PASS |
| No orphaned owner/category/type relations | PASS |
| Test property cleanup (archive) | PASS |

### Area conversion verification

PostgreSQL and API responses matched the following conversions to the stored four decimal places:

- 2.5 acres → **10,117.1411 m²**
- 25 cents → **1,011.7141 m²**
- 10,890 sq.ft → **1,011.7141 m²**
- 1 hectare → **10,000.0000 m²**

All five supported units, including SQ_METER, were covered by the API or focused conversion tests.

## Validation Results

Rejected with HTTP 400 and no new property rows:

- Missing title
- Missing property type
- Missing price
- Negative price
- Missing area
- Zero area
- Invalid measurement unit
- BHK outside the supported 1–4 range or non-integer
- Invalid pincode/location
- Unknown category/type combination
- Type-specific details belonging to a different property type
- `rentPeriod` supplied for a SALE property

Valid payloads with omitted `details`/media were accepted. Rent and lease terms were accepted and stored when provided.

## Bugs Found and Fixed

1. **Industrial Building could not be selected** — absent from the seeded industrial type catalog. Added `industrial-building` to the seed data and reseeded the database.
2. **Apartment facing was unsupported** — validation/service mapping had no apartment-facing persistence field. Added optional apartment facing through validation, Prisma, response mapping, and database migration.
3. **Rent period and deposit could not be stored** — no pricing columns or API fields existed. Added optional rent period/deposit to create, update, persistence, and response mapping.
4. **BHK accepted invalid values** — changed validation to allow only integers 1–4.

### Migration

Applied `20261128083510_add_apartment_facing_rent_terms`:

- Adds nullable `ApartmentDetails.facing`.
- Adds `RentPeriod` enum.
- Adds nullable `PropertyPricing.rentPeriod` and `PropertyPricing.deposit`.

Prisma reports the database schema is up to date.

## PASS/FAIL Checklist

| Requested feature | Result |
|---|---|
| Apartment | PASS |
| Independent House | PASS |
| Villa | PASS |
| Residential Plot | PASS |
| Agricultural Land | PASS |
| Commercial Property | PASS |
| Industrial Property | PASS |
| Property Price | PASS |
| Area Unit Conversion | PASS |
| Optional Media | PASS |
| Property Update | PASS |
| Database Saving | PASS |
| Validation | PASS |

## Build and Regression Validation

- `npm run test:properties` — **PASS**, 5/5.
- Authenticated API checks — **PASS**, 21/21.
- `npm run check` — **PASS**.
- `npm run build` — **PASS**.
- `npx prisma migrate status` — **PASS**, schema up to date.

## Remaining Issues

- No known Add Property defects remain in the tested feature.
- Deployments must apply the new migration and run the existing seed command so the new Industrial Building type is available in the catalog.
- Rent period and deposit are optional; the API does not require either for RENT/LEASE because the request allows optional listing information.
