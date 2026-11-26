# BD E-Commerce API

Laravel 13 REST API for the Bangladesh e-commerce platform. API-only: the storefront and admin are the Next.js app in `../frontend`.

## Quick start

Requirements: PHP 8.3+ (`pdo_mysql`, `mbstring`, `intl`, `bcmath`), Composer, MySQL 8 running locally. No Docker and no Redis are needed for development.

```bash
sudo mysql < database/setup/create-databases.sql   # once: creates ecommerce, ecommerce_test and the app user
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve                    # http://localhost:8000/api/v1/health
php artisan queue:work --queue=default,notifications,payments,couriers   # second terminal
```

Seeded: 8 divisions, 64 districts, 525 upazilas and thanas, three delivery zones, eight staff roles, and a super admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

Local sign-in: any Bangladeshi mobile number with OTP `123456` (`OTP_FIXED_CODE`, honoured only when `APP_ENV` is `local` or `testing`). Admin: `admin@example.com` / `change-me-now`.

If your MySQL uses a different user, password or port, edit `DB_*` in `.env`. `docker-compose.optional.yml` exists for anyone who prefers containers; it is not part of the normal setup.

## Generate a feature

```bash
php artisan make:module-crud Catalog Category   # migration, model, requests, resource, controllers, actions, routes, tests
php artisan migrate && php artisan test --filter=CategoryCrud
```

## Tests

```bash
composer test          # runs on the ecommerce_test MySQL database
composer lint          # Pint, check only
```

## What is here

| Area | Path |
|---|---|
| Shared kernel (money, API envelope, idempotency, audit, SMS) | `app/Platform` |
| Locations and delivery zones | `app/Modules/Geo` |
| Customers, staff, OTP, roles and permissions | `app/Modules/Identity` |
| Brands (generated reference CRUD) | `app/Modules/Catalog` |
| CRUD generator templates | `stubs/module-crud` |
| Platform migrations | `database/migrations` |
| Module migrations | `app/Modules/*/Database/Migrations` |

## Documentation

| Question | Document |
|---|---|
| How is it built and what are the rules? | `../docs/ARCHITECTURE.md` |
| How do I add a module or endpoint? | `../docs/DEVELOPER_GUIDE.md` |
| What are the tables? | `../docs/DATABASE.md` |
| What does the API look like? | `../docs/API_CONTRACT.md` |
| Why was it decided this way? | `../docs/ARD.md` |
| What do I build next? | `../docs/tasks/` and `../docs/plans/ROADMAP.md` |

## Production notes

- Set `APP_ENV=production`, `APP_DEBUG=false`, unset `OTP_FIXED_CODE`, set a real `SMS_DRIVER`.
- Set `FRONTEND_URLS` to the exact storefront origins.
- Switch `CACHE_STORE` and `QUEUE_CONNECTION` from `database` to `redis`, with separate Redis instances for cache (LRU eviction) and queues (`noeviction`).
- Run one scheduler (`php artisan schedule:work`) and supervised queue workers.
- Remove `ADMIN_EMAIL` and `ADMIN_PASSWORD` after the first seed and change that password.
