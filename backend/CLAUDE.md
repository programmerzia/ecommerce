# Backend (Laravel 13 API)

API-only modular monolith on MySQL 8. No Docker and no Redis needed for development (cache and queue use the database driver). Full picture: `../docs/ARCHITECTURE.md`. How to build a feature: `../docs/DEVELOPER_GUIDE.md`. The Geo module is the reference implementation: copy its structure.

## Commands

```bash
sudo mysql < database/setup/create-databases.sql   # once
php artisan migrate --seed
php artisan serve
composer test                          # runs on the ecommerce_test MySQL database
php artisan test --filter=<Name>
./vendor/bin/pint
php artisan make:module <Name>
php artisan make:module-crud <Module> <Model>   # full working CRUD slice + tests
php artisan route:list --path=api
```

## Layout

- `app/Platform/` shared kernel. Never imports a module.
- `app/Modules/<Name>/` one folder per module: `Routes/{api,admin}.php`, `Http/{Controllers,Requests,Resources}`, `Actions`, `Models`, `Contracts`, `Events`, `Database/{Migrations,Seeders}`, `<Name>ServiceProvider.php`.
- `bootstrap/providers.php` one line per module.
- `tests/Feature/<Module>/`, `tests/Unit/`. Helpers in `tests/Pest.php`: `actingAsCustomer()`, `actingAsStaff($role)`.

## Layers

Route -> FormRequest (validate, authorize) -> Controller (thin) -> Action (rules, transaction) -> Model (Eloquent) -> Resource (JSON). There is no repository layer (ADR-021): Actions use Eloquent directly; reusable queries are model scopes.

## Rules

1. Controller: validate with a FormRequest, call one Action, return `ApiResponse::success(Resource::make(...))`. No logic, no hand-built JSON.
2. Business failure: `throw new ApiException('CODE', __('message'), status)`. Register the code in `../docs/API_CONTRACT.md` §4 first.
3. Money: `Money` objects only, columns `decimal(12,2)` with `MoneyCast`, JSON as integer poisha. No `float`, `round()` or `number_format()` on money.
4. Another module: import only from its `Contracts\` or `Events\`. `ArchitectureTest` fails otherwise.
5. Writes to money, stock or status: inside `DB::transaction`, with the history or ledger row in the same transaction, and `Audit::record()` where SRS §14.3 requires.
6. Counters (stock, coupon uses, OTP attempts): conditional single-statement `UPDATE ... WHERE`, then check affected rows. Not read-then-write.
7. Third-party calls: queued job, dispatched after commit. Never inside a transaction.
8. POSTs that create orders, payments, refunds or stock movements: `->middleware('idempotent')`.
9. Customer routes: `auth:customer`, and always query through `$request->user()`. Admin routes live in `Routes/admin.php` (already `auth:staff`) and each names a permission.
10. Customer-owned records are exposed by `public_id` (`HasPublicId`), never the numeric id.
11. `env()` only in `config/`. User-facing strings through `__()` with a literal English text, and its Bangla in `lang/bn.json` (`TranslationsTest` fails on a missing or stale key). Entities carry `name_en` and `name_bn`.
12. Every endpoint: tests for success, main failure and permission or ownership.
13. Seeders called from `DatabaseSeeder` are idempotent and hold reference data only.
14. Models are strict outside production: eager-load relations, select the columns you read.

## Auth

- Guards: `customer` (phone OTP) and `staff` (email and password, spatie roles under guard `staff`). Tokens do not cross.
- Permissions: `app/Modules/Identity/Support/Permissions.php`. Add there, map to roles, re-run `RolesAndPermissionsSeeder`.
- Local: OTP is `123456`; SMS text goes to `storage/logs/laravel.log`.

## When you finish a task

Update `../docs/API_CONTRACT.md` (move the endpoint from §6 to §5 with a real example), `../docs/DATABASE.md` (mark the table built), and tick the task in `../docs/tasks/`.
