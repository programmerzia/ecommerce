# M0: Foundation

## Built (2026-11-26)

All of this is in `backend/`, covered by 61 tests that run on MySQL.

- [x] Laravel 13 API-only project on MySQL 8, Pest, Pint; no Docker or Redis needed for development
- [x] `php artisan make:module-crud <Module> <Model>`: generates a full CRUD slice with passing tests; `Catalog/Brand` is its reference output
- [x] Module system: `ModuleServiceProvider`, `php artisan make:module`, architecture tests for module boundaries
- [x] API envelope, `ApiException`, exception rendering with stable error codes, forced JSON
- [x] Request id on every response and log line; `Accept-Language` handling; CORS from `FRONTEND_URLS`; API rate limit
- [x] `Money` value object and `MoneyCast`; build fails on float money columns
- [x] `idempotent` middleware with stored responses
- [x] Audit log (`Audit::record`) and `GET /admin/audit-logs`
- [x] SMS contract, log driver, queued `SendSmsJob`
- [x] `BdPhone` normalisation; `HasPublicId` ULIDs
- [x] Identity: customers with phone OTP sign-in (rate limits, attempt lockout, single-use codes), profile, logout
- [x] Identity: staff login, lockout, two isolated Sanctum guards
- [x] Roles and permissions catalogue for all eight SRS staff roles, idempotent seeder, bootstrap super admin
- [x] Geo: 8 divisions, 64 districts, 525 upazilas and thanas, three delivery zones, location and delivery-fee endpoints, audited zone editing
- [x] Health endpoint; scheduled pruning of expired tokens and idempotency keys
- [x] Frontend API layer `frontend/src/lib/api` (client, money, auth, locations)

## Follow-ups

| | ID | Task | Size | Done when | Depends | Owner |
|---|---|---|---|---|---|---|
| [x] | FND-01 | CI pipeline (GitHub Actions) | S | Every pull request runs Pint and `composer test` against a MySQL service, plus `tsc` and the frontend tests | | |
| [ ] | FND-02 | Staging environment | M | The API and the Next.js app are deployed on every merge to main; seeded; reachable by the team | FND-01, OPS-01 | |
| [x] | FND-03 | Bangla translations for API messages | S | `lang/bn.json` covers every `__()` string; a test fails when a key is missing | | |
| [x] | FND-04 | Customer addresses | M | `customer_addresses` table and `/addresses` CRUD; one default per customer; upazila validated against Geo | | |
| [x] | FND-05 | Staff management endpoints | M | `/admin/staff` list, create, update, deactivate, assign roles; role and permission changes audited; a staff member cannot remove their own last super-admin role | | |
| [ ] | FND-06 | Two-factor authentication for staff | M | TOTP enrolment and challenge on login; required for `super-admin`, `admin`, `accounts-manager` | FND-05 | |
| [x] | FND-07 | Customer sessions and account deletion | S | List and revoke own tokens; deletion anonymises the profile and keeps orders | | Sessions done (API_CONTRACT §5.40). **Account deletion not done.** Addresses: §5.40. |
| [ ] | FND-08 | OpenAPI document | M | Generated from the code (Scramble or equivalent) at `/docs/api` outside production; CI fails when it cannot be generated; TypeScript types generated into `frontend/src/lib/api` | | |
| [x] | FND-09 | File uploads | M | `POST /admin/uploads` and a customer upload endpoint store validated images on the S3 disk, strip metadata, return a path; private disk and signed URLs for sensitive documents | | |
| [ ] | FND-10 | Horizon for queues | S | Horizon installed with supervisors for `default`, `notifications`, `payments`, `couriers`; dashboard restricted to `super-admin` | | |
| [x] | FND-11 | Settings store | S | `settings` table, typed `Settings::get/set`, cached, audited, `/admin/settings`; seeded with free-delivery threshold, COD limit, return window, store profile | | |
| [x] | FND-12 | Admin customers | S | `/admin/customers` list, detail with order history, block and unblock (audited) | ORD-01 for history | |
| [ ] | FND-14 | Redis for cache and queues | S | Staging and production use `redis` for `CACHE_STORE` and `QUEUE_CONNECTION` with separate instances (ADR-009); development stays on the database driver | OPS-01 | |
| [ ] | FND-13 | Complete the Dhaka thana list and add other metropolitan thanas | S | Chattogram, Sylhet, Rajshahi, Khulna metro thanas added to `upazilas.json`; reviewed by operations | | |
