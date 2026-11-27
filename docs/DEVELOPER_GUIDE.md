# Backend Developer Guide (DEVELOPER_GUIDE.md)

How to run the backend, how a feature is put together, and how to build a new module. The Geo module is the worked example throughout: it is small, complete and tested. Open its files next to this guide.

Read first: `docs/ARCHITECTURE.md` §3 (the rules). Reference while working: `docs/DATABASE.md`, `docs/API_CONTRACT.md`.

---

## 1. Run it

Requirements: PHP 8.3+ with `pdo_mysql`, `mbstring`, `intl`, `bcmath`; Composer; MySQL 8 installed and running locally. No Docker. No Redis: cache and queues use the database in development.

```bash
cd backend
sudo mysql < database/setup/create-databases.sql   # once: creates ecommerce, ecommerce_test and the app user
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed        # schema, 8 divisions, 64 districts, 525 upazilas, roles, first admin
php artisan serve                 # http://localhost:8000
php artisan queue:work --queue=default,notifications,payments,couriers   # second terminal
```

Check it:

```bash
curl -s localhost:8000/api/v1/health
curl -s -X POST localhost:8000/api/v1/auth/send-otp  -H 'Content-Type: application/json' -d '{"phone":"01711223344"}'
curl -s -X POST localhost:8000/api/v1/auth/verify-otp -H 'Content-Type: application/json' -d '{"phone":"01711223344","code":"123456"}'
curl -s -X POST localhost:8000/api/v1/admin/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"admin@example.com","password":"change-me-now"}'
```

Local conveniences, set in `.env.example`: every OTP is `123456` (`OTP_FIXED_CODE`, ignored outside `local` and `testing`), SMS text is written to `storage/logs/laravel.log`, and the first super admin is `admin@example.com` / `change-me-now`.

| Command | What it does |
|---|---|
| `composer test` | Full suite on the `ecommerce_test` MySQL database, a few seconds |
| `php artisan test --filter=Locations` | One file or test |
| `./vendor/bin/pint` | Format. `composer lint` checks without changing |
| `php artisan route:list --path=api` | Every endpoint |
| `php artisan make:module Catalog` | Scaffold an empty module |
| `php artisan make:module-crud Catalog Category` | Generate a complete CRUD slice with passing tests |
| `php artisan migrate:fresh --seed` | Rebuild the local database |

---

## 2. The layers: what goes where

There is one way to build an endpoint in this codebase. Learn it once and every module looks the same.

```
Route  ->  FormRequest  ->  Controller  ->  Action  ->  Model  ->  Resource
 URL       validate +       3 lines:       the rule,    table      JSON shape
           permission       pass through   transaction,
                                           audit
```

| Layer | Folder | Put here | Never put here |
|---|---|---|---|
| Route | `Routes/api.php`, `Routes/admin.php` | URL, HTTP verb, middleware (`auth:customer`, `can:x.y`, `idempotent`) | Closures with logic |
| FormRequest | `Http/Requests` | `rules()` for validation, `authorize()` for the permission | Database writes |
| Controller | `Http/Controllers` | Take `$request->validated()`, call one Action, return `ApiResponse::...(Resource)` | `if` statements about business rules, `DB::`, hand-built arrays |
| Action | `Actions` | One use case per class, one public `handle()`. The transaction, the rules, `Audit::record`, `throw new ApiException` | Anything about HTTP (`Request`, `response()`) |
| Model | `Models` | `$fillable`, `casts()`, relationships, query scopes (`scopeActive`) | Business rules, calls to other modules |
| Resource | `Http/Resources` | The exact JSON fields | Queries (eager-load before, in the controller or action) |

**Is there a repository layer? No (ADR-021).** Actions and controllers use Eloquent directly. A query that is needed in more than one place becomes a scope on the model (`Brand::active()`). When another module needs your data, it goes through a `Contracts` interface (§5), which gives the isolation a repository would, only at the module boundary where it matters.

**Simple reads** (a list, a detail page) may query in the controller, as the generated controllers do. Anything that writes goes through an Action.

**Which helpers are ready?** See the table in `docs/ARCHITECTURE.md` §5: the response envelope, `ApiException`, `Money`, `Pagination::perPage`, `Audit::record`, `SendSmsJob`, `BdPhone`, `HasPublicId`, and the test helpers `actingAsCustomer()` and `actingAsStaff($role)`.

---

## 3. The fast path: generate, then edit

Most tasks start the same way. Do not write the files by hand.

```bash
php artisan make:module-crud Catalog Category
php artisan migrate
php artisan test --filter=CategoryCrud      # 6 tests, all passing, before you have written a line
```

That creates, inside `app/Modules/Catalog/` (creating the module too if it does not exist):

| File | What you get |
|---|---|
| `Database/Migrations/..._create_categories_table.php` | Table with `slug`, `name_en`, `name_bn`, `is_active`, timestamps, soft deletes |
| `Models/Category.php` | Fillable, casts, `active()` scope |
| `Http/Requests/StoreCategoryRequest.php`, `UpdateCategoryRequest.php` | Validation and the permission check |
| `Http/Resources/CategoryResource.php` | JSON shape |
| `Actions/CreateCategory.php`, `UpdateCategory.php`, `DeleteCategory.php` | Transaction and audit row |
| `Http/Controllers/CategoryController.php` | Public: paginated list of active rows, detail by slug |
| `Http/Controllers/Admin/CategoryController.php` | Staff: list with search and filter, create, show, update, delete |
| `Routes/api.php`, `Routes/admin.php` | Seven routes appended |
| `tests/Feature/Catalog/CategoryCrudTest.php` | Public list and detail, staff create, update, delete with audit, validation, search, permission |

Endpoints you now have: `GET /api/v1/categories`, `GET /api/v1/categories/{slug}`, and under `/api/v1/admin/categories`: `GET`, `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}`.

Then make it yours, in this order, running the test after each step:

1. **Migration:** add the real columns from `docs/DATABASE.md`. Run `php artisan migrate:fresh --seed`.
2. **Model:** add them to `$fillable` and `casts()`; add relationships.
3. **Both FormRequests:** add a rule for each new field.
4. **Resource:** add each field to the JSON.
5. **Actions:** add the business rules the task describes (for example, refuse to delete a category that has products).
6. **Test:** add a case for every rule you added.
7. **Docs:** the endpoint moves to §5 of `docs/API_CONTRACT.md`; the table is marked built in `docs/DATABASE.md`.

The permission prefix defaults to the module name (`catalog.view`, `catalog.manage`). Use `--permission=orders` to choose another. `app/Modules/Catalog` with `Brand` is the generated output, unedited: read it as the reference.

The templates are in `backend/stubs/module-crud/`. If the team agrees a better pattern, change the template so every future feature gets it.

---

## 4. Anatomy of a hand-written feature

One endpoint, top to bottom: `PATCH /api/v1/admin/delivery-zones/{zone}`.

| Step | File | What it is responsible for |
|---|---|---|
| Route | `Modules/Geo/Routes/admin.php` | The URL. `auth:staff` is already applied to this file. |
| Request | `Http/Requests/UpdateDeliveryZoneRequest.php` | `authorize()` checks the permission; `rules()` validates. Money arrives as integer poisha. |
| Controller | `Http/Controllers/Admin/DeliveryZoneController.php` | Three lines: take validated input, call the Action, return a Resource in the envelope. |
| Action | `Actions/UpdateDeliveryZone.php` | The use case. Opens the transaction, applies the change, writes the audit row. |
| Model | `Models/DeliveryZone.php` | Table mapping and casts. `base_fee` is cast to `Money`. |
| Resource | `Http/Resources/DeliveryZoneResource.php` | The JSON shape. The only place it is defined. |
| Test | `tests/Feature/Geo/LocationsTest.php` | Success, audit row, validation failure, permission denied. |

The controller, in full:

```php
public function update(UpdateDeliveryZoneRequest $request, DeliveryZone $zone, UpdateDeliveryZone $action): JsonResponse
{
    $zone = $action->handle($zone, $request->validated());

    return ApiResponse::success(DeliveryZoneResource::make($zone), __('Delivery zone updated'));
}
```

If a controller method grows past this, the logic belongs in the Action.

---

## 5. Building by hand: walkthrough

Use this when the generator's shape does not fit (a non-CRUD endpoint such as place-order). The steps are the same ones the generator performs. Example: brands.

**1. Scaffold.**

```bash
php artisan make:module Catalog
```

This creates `app/Modules/Catalog/` with every folder, `CatalogServiceProvider`, empty route files, `tests/Feature/Catalog/`, and registers the provider in `bootstrap/providers.php`.

**2. Migration.** Put it in `app/Modules/Catalog/Database/Migrations/`. Take the columns from `docs/DATABASE.md` §5. Name it with a timestamp later than every table it references.

```php
Schema::create('brands', function (Blueprint $table) {
    $table->id();
    $table->string('slug')->unique();
    $table->string('name_en');
    $table->string('name_bn');
    $table->string('logo_path')->nullable();
    $table->boolean('is_active')->default(true);
    $table->timestamps();
    $table->softDeletes();
});
```

Money columns are `$table->decimal('selling_price', 12, 2)`. A `float` fails the build.

**3. Model.** `app/Modules/Catalog/Models/Brand.php`. Declare `$fillable` and `casts()`. Money columns: `'selling_price' => MoneyCast::class`.

**4. Action.** One class per use case in `Actions/`, with a single public `handle()` method. Writes go in `DB::transaction`. Throw `ApiException` for business failures:

```php
throw new ApiException('OUT_OF_STOCK', __('Only :n left in stock', ['n' => $available]), 409, ['available' => $available]);
```

Add the code to `docs/API_CONTRACT.md` §4 first.

**5. Request, Resource, Controller.** As in §4. Reads that need no rules may query in the controller, as `LocationController` does.

**6. Routes.**

```php
// Routes/api.php            -> /api/v1/brands
Route::get('brands', [BrandController::class, 'index']);

// Routes/admin.php          -> /api/v1/admin/brands   (auth:staff already applied)
Route::post('brands', [Admin\BrandController::class, 'store'])->middleware('can:catalog.manage');
```

Customer-only routes add `->middleware('auth:customer')`. Money-moving POSTs add `->middleware('idempotent')`.

**7. Permission.** If you need one that does not exist, add it to `Identity/Support/Permissions.php` (`ALL` and the roles that should hold it) and re-run the seeder. It is idempotent.

**8. Tests.** `tests/Feature/Catalog/BrandsTest.php`:

```php
it('lists active brands', function () {
    Brand::create(['slug' => 'sony', 'name_en' => 'Sony', 'name_bn' => 'সনি']);

    $this->getJson('/api/v1/brands')->assertOk()->assertJsonPath('data.0.slug', 'sony');
});

it('lets a product manager create a brand', function () {
    actingAsStaff('product-manager');

    $this->postJson('/api/v1/admin/brands', ['slug' => 'sony', 'name_en' => 'Sony', 'name_bn' => 'সনি'])->assertCreated();
});

it('refuses staff without catalog.manage', function () {
    actingAsStaff('customer-support');

    $this->postJson('/api/v1/admin/brands', [])->assertStatus(403);
});
```

Helpers `actingAsCustomer()` and `actingAsStaff($role)` are in `tests/Pest.php`.

**9. Contract and docs.** Move the endpoint from §6 to §5 of `docs/API_CONTRACT.md` with a real example response. Mark the table **built** in `docs/DATABASE.md`. Tick the task in `docs/tasks/`.

**10. Seed data.** Reference data that production needs goes in a module seeder called from `DatabaseSeeder` and must be idempotent (`upsert`, `firstOrCreate`). Demo products go in a separate seeder that `DatabaseSeeder` never calls.

---

## 6. Talking to another module

Never import another module's model or action. Depend on its contract.

The provider side, already in Geo:

```php
// Modules/Geo/Contracts/DeliveryZoneResolver.php
interface DeliveryZoneResolver { public function forUpazila(int $upazilaId): DeliveryZone; }

// Modules/Geo/GeoServiceProvider.php
$this->app->bind(DeliveryZoneResolver::class, ResolveDeliveryZone::class);
```

The consumer side, in the Checkout module you will write:

```php
use App\Modules\Geo\Contracts\DeliveryZoneResolver;     // allowed: Contracts namespace

class BuildQuote
{
    public function __construct(private DeliveryZoneResolver $zones) {}

    public function handle(Cart $cart, int $upazilaId): Quote
    {
        $zone = $this->zones->forUpazila($upazilaId);   // throws LOCATION_NOT_SERVICEABLE
        ...
    }
}
```

`use App\Modules\Geo\Models\Upazila;` inside Checkout fails `ArchitectureTest`. If you need something Geo does not expose, add a method to its contract.

To react to something that happened elsewhere, listen to that module's event (`App\Modules\Orders\Events\OrderPlaced`). Listeners with side effects implement `ShouldQueue` and set `public bool $afterCommit = true;`.

Contracts return plain data where possible (a readonly DTO or an array), so the consumer does not come to depend on the provider's Eloquent model. Geo returns its model because a zone is small and stable; Catalog returns `VariantSnapshot` DTOs: `app(ProductCatalog::class)->variantsForSale([$variantId, ...])` gives them keyed by variant id (unknown or removed ids are absent; check `->sellable` and `->notSellableReason`). The demo catalogue is loaded with `php artisan db:seed --class='App\Modules\Catalog\Database\Seeders\DemoCatalogSeeder'` (not in `DatabaseSeeder`, refuses production, safe to re-run). The storefront's three demo coupons (`WELCOME200`, `EID10`, `FREESHIP`, public) are loaded the same way with `--class='App\Modules\Promotions\Database\Seeders\DemoCouponSeeder'`.

---

## 7. Recipes

**Money.**

```php
$line = $variant->selling_price->times($quantity);            // Money
$discount = $subtotal->percentage(1000)->min($coupon->max_discount_amount);   // 10%, capped
$total = $subtotal->minus($discount)->plus($deliveryCharge);
$total->toDecimal();   // "5700.00"   for logs or CSV
json_encode($total);   // {"amount":570000,"currency":"BDT"}
```

Validate incoming money as `['required', 'integer', 'min:0']` and build it with `Money::fromPoisha()`. Never `(float)`, never `round()`.

**Stock-style conditional update** (the pattern for any counter that must not go wrong):

```php
$updated = Inventory::where('variant_id', $id)
    ->whereRaw('on_hand - reserved >= ?', [$qty])
    ->update(['reserved' => DB::raw('reserved + '.(int) $qty)]);

if ($updated === 0) {
    throw new ApiException('OUT_OF_STOCK', ...);
}
```

`VerifyOtpAndLogin` uses the same pattern for attempt counting and single-use codes.

**State transitions.** Keep the allowed transitions in one map per machine and go through one method that checks the map, updates the row with `WHERE status = :from`, and writes the history row. No `$order->status = '...'` anywhere else.

**Audit.** Inside the transaction: `Audit::record('order.cancelled', $order, ['status' => $from], ['status' => 'cancelled', 'reason' => $reason]);`

**SMS.** `SendSmsJob::dispatch(BdPhone::normalize($phone), $text);` When the Notifications module exists, call it instead so templates and logs are applied.

**Caching reference data.** `Cache::remember('catalog:categories', 3600, fn () => ...)` and `Cache::forget('catalog:categories')` in every write Action. Never `Cache::flush()`.

**Owner scoping.** `$request->user()->orders()->where('public_id', $id)->firstOrFail()`. Never `Order::findOrFail($id)` on a customer route.

**Webhooks.** Insert the raw payload into the inbox table with its unique key, return 200, dispatch a job. Do the work in the job.

**Scheduled work.** Add to `routes/console.php` with `->withoutOverlapping()` and `->onOneServer()`.

---

## 8. Definition of done

A task is done when:

1. The endpoint behaves as `docs/API_CONTRACT.md` says, and the contract is updated with a real example.
2. Feature tests cover success, the main failure, and the permission or ownership check.
3. `composer test` and `./vendor/bin/pint --test` pass.
4. No rule in `docs/ARCHITECTURE.md` §3 is broken.
5. Money, stock and status changes are transactional, write their history row, and are audited where SRS §14.3 requires.
6. `docs/DATABASE.md` and the task list are updated.

---

## 9. Troubleshooting

| Symptom | Cause |
|---|---|
| `MissingAttributeException` or `LazyLoadingViolationException` in a test | Strict models. Select the column or eager-load the relation (`->with(...)`). |
| `[x] must be assigned a Money instance` | You assigned a number to a money column. Use `Money::fromPoisha()`. |
| `401` on an admin route with a valid-looking token | It is a customer token. Tokens do not cross audiences. |
| `403` for a staff member who should have access | The permission is missing from their role in `Permissions.php`, or the seeder was not re-run. |
| OTP never arrives locally | It is in `storage/logs/laravel.log`, and it is `123456`. If the queue is `redis`, run a worker. |
| Migration fails on a foreign key | Its timestamp is earlier than the table it references. |
| `ArchitectureTest` fails | You imported another module's internals. Use or extend its contract. |
| `SQLSTATE[HY000] [2002]` or access denied | MySQL is not running, or `database/setup/create-databases.sql` was not run. Check `DB_*` in `.env`. |
| A queued job (SMS, later emails) never runs | Start a worker: `php artisan queue:work`. |

---

## 10. Who should build what

| Level | Good first tasks | Not yet |
|---|---|---|
| **Junior** | Anything that starts from `make:module-crud`: brands, categories, banners, CMS pages, coupons CRUD, settings screens, admin lists and filters, wishlist, saved addresses. Tests for existing endpoints. Frontend switch-over tasks FE-01, FE-02. | Money calculations, stock, order status changes, payments |
| **Mid** | Products with variants, cart, checkout quote, admin order screens, reviews, returns request, notifications, reports, search, courier and SMS drivers | The four core pieces below, unless paired with a senior |
| **Senior** | Stock ledger (INV-02, INV-03), place-order (CHK-04), order state machine (ORD-02), payment callback processing and refunds (PAY-04, PAY-05, PAY-08), coupon redemption limits (PRM-03), COD settlement (SHP-08) | |

A mistake in the senior list loses money or oversells stock, and the bug is usually a race that only shows under load. Everything else is safe to learn on, because the generator, the strict models, the architecture tests and code review catch the common mistakes.

Review rule for junior pull requests: the reviewer checks the Action and the test file first. If the controller has more than a few lines per method, send it back.
