# Backend Test Report

**Test date:** 2026-11-28
**Environment:** Windows, Node.js 24.19.0, PostgreSQL local instance
**Base URL:** http://localhost:5000

## Executive Summary

| Metric | Result |
|---|---:|
| Total tests | 57 |
| Passed | 57 |
| Failed | 0 |
| Bugs found | 0 |
| Bugs fixed | 0 |
| Overall result | PASS |

The complete seller-to-buyer flow, database verification, authentication lifecycle, property lifecycle, media/document operations, validation, authorization, and security checks passed.

## Test Preparation

- Applied the initial Prisma migration.
- Verified migration state; database schema is up to date.
- Seeded property categories, types, and amenities.
- Started the backend on port 5000.
- Used a temporary local SMTP sink on 127.0.0.1:1025 for real password-recovery email delivery.
- Used unique random email and phone values for each test run.
- Created and verified a real property, media record, document record, listing history, and report.

## Seller-to-Buyer Full Flow

| Step | Result |
|---|---|
| Seller signup | PASS |
| Seller login | PASS |
| Forgot password email delivery | PASS |
| Reset password with emailed one-time token | PASS |
| Login with the new password | PASS |
| Create draft property | PASS |
| Update property | PASS |
| Upload property image | PASS |
| Set primary image | PASS |
| Upload private PDF document | PASS |
| Publish property | PASS |
| Buyer browses anonymously | PASS |
| Buyer searches property | PASS |
| Buyer applies filters | PASS |
| Buyer opens public details | PASS |
| Buyer sees correct seller name and phone | PASS |
| Property and upload records verified in PostgreSQL | PASS |
| Pause property | PASS |
| Reactivate property | PASS |
| Mark property SOLD | PASS |
| Archive property | PASS |

## API-wise Test Results

| API area | Tests performed | Result |
|---|---:|---|
| System and Swagger | Health, API info, Swagger JSON | 3/3 PASS |
| Authentication | Register, duplicate register, login, wrong password, me, forgot/reset, refresh, logout | 10/10 PASS |
| User profile | Profile read/update, contact validation, password change | 4/4 PASS |
| Public properties | Browse, search, filters, details, latest-style browse, invalid IDs/filters | 9/9 PASS |
| Seller properties | Create, validation, read, update, owned list, archive | 6/6 PASS |
| Listing lifecycle | DRAFT, PUBLISHED, PAUSED, SOLD, invalid transition | 6/6 PASS |
| Media | Valid PNG upload, primary, invalid content, public delivery, delete | 5/5 PASS |
| Documents | Private upload, list, delete | 3/3 PASS |
| Amenities and categories | Public catalog retrieval, unknown amenity rejection | 4/4 PASS |
| Reports | Anonymous report submission | 1/1 PASS |
| Database | Property, owner, price, listing, details, location, media and document verification | 2/2 PASS |
| Error handling and security | Unauthorized access, invalid token, 404, invalid UUID, invalid search, unknown amenity, oversized JSON | 7/7 PASS |

## Database Verification

The test created a real PostgreSQL record and confirmed:

- The user email and profile belong to the registered seller.
- The seller phone matches the public property response.
- The property title and description updates are stored.
- Price and currency are stored correctly.
- Property location, apartment details, amenities, and listing status match the API.
- Uploaded media and private document metadata are stored in the database.
- Password-reset tokens are consumed after use.
- The password reset increments the user's token version and revokes refresh sessions.
- Refresh logout revokes the refresh token.

## Build and Type-check

| Check | Result |
|---|---|
| `npm run check` | PASS - no TypeScript errors |
| `npm run build` | PASS - compiled successfully |
| `npx prisma migrate status` | PASS - schema is up to date |

## Security Test Result

| Security check | Result |
|---|---|
| Protected seller APIs reject missing bearer authentication | PASS |
| Invalid bearer tokens are rejected | PASS |
| Password reset old-password rejection | PASS |
| Password reset sessions revoke existing access/refresh sessions | PASS |
| Refresh token rotation and logout revocation | PASS |
| Duplicate email/phone registration is rejected | PASS |
| User password verification is enforced for password/contact changes | PASS |
| Listing status transitions enforce terminal-state rules | PASS |
| Unauthorized property operations are denied | PASS |
| Invalid UUID and malformed property data are rejected | PASS |
| Oversized JSON bodies are rejected | PASS |
| Public media is exposed only for published, active, available listings | PASS |

The Helmet and CORS middleware also loaded successfully, and Swagger/documentation endpoints were reachable.

## Bugs Found

No application bugs were found in the final clean 57-test pass.

Some earlier development-run failures were harness/setup issues and were corrected before the final pass:

- SMTP email output was quoted-printable encoded; the test harness decoded it.
- Repeated test runs initially reused email/phone values or timestamps.
- Public property contact fields are named `seller`, and listing status is `listingStatus`; the harness was corrected to verify the actual API response shape.

These were not backend code defects.

## Bugs Fixed

No backend source-code fixes were required.

## Remaining Issues

- The checked-in `.env` does not contain SMTP credentials. In the unconfigured default environment, password recovery correctly returns `503 Password recovery is unavailable`; production or real-user testing requires SMTP_HOST, EMAIL_FROM, and any required SMTP authentication.
- The test used a temporary local SMTP sink rather than an external email provider. This validates message creation and reset-token consumption without proving delivery through a real provider.
- The test was not able to validate external third-party SMTP provider deliverability, DNS, spam placement, or provider quotas.

## Conclusion

**PASS — 57/57 tests.** The backend completed the full real seller and buyer API flow and database verification without application defects in the tested environment.
