<?php

namespace App\Console\Commands;

use App\Console\Demo\DemoApi;
use App\Console\Demo\DemoCatalogBuilder;
use App\Console\Demo\DemoCatalogData;
use App\Console\Demo\DemoContent;
use App\Console\Demo\DemoImages;
use App\Console\Demo\DemoOrders;
use App\Modules\Catalog\Models\Category;
use App\Modules\Cms\Actions\CreateBanner;
use App\Modules\Cms\Actions\CreateHomeSection;
use App\Modules\Cms\Actions\UpdatePage;
use App\Modules\Cms\Models\Banner;
use App\Modules\Cms\Models\HomeSection;
use App\Modules\Cms\Models\Page;
use App\Modules\Geo\Actions\UpdateDeliveryZone;
use App\Modules\Geo\Models\DeliveryZone;
use App\Modules\Identity\Models\Staff;
use App\Modules\Promotions\Actions\CreateCoupon;
use App\Modules\Promotions\Database\Seeders\DemoCouponSeeder;
use App\Modules\Promotions\Models\Coupon;
use App\Platform\Settings\Settings;
use App\Platform\Sms\LogSmsGateway;
use App\Platform\Sms\SmsGateway;
use App\Platform\Support\BdPhone;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * php artisan demo:seed : a believable Bangladeshi electronics and lifestyle store for a test server. Safe to run twice.
 * Everything that has state (orders, stock, payments, shipments, returns, refunds, reviews, tickets, notifications)
 * is driven through the application's own endpoints and Actions, so the books are consistent. See docs/DEMO.md.
 */
class DemoSeed extends Command
{
    protected $signature = 'demo:seed {--force : Run even when APP_ENV=production}';

    protected $description = 'Load a complete demo store (catalogue, staff, customers, 45 days of orders and after-sales) for a test server';

    /** Staff accounts: email => [name, role]. */
    public const STAFF = [
        'manager@demo.test' => ['Demo Store Manager', 'admin'],
        'orders@demo.test' => ['Demo Order Manager', 'order-manager'],
    ];

    /** Roles the seeder acts as. Those without a demo account of their own are played by the super admin. */
    private const ACTING_ROLES = ['admin', 'product-manager', 'inventory-manager', 'order-manager', 'accounts-manager', 'customer-support', 'delivery-manager'];

    /** @var array<string, string> role => bearer token */
    private array $bearer = [];

    /** @var list<int> ids of the personal access tokens this run created, removed at the end */
    private array $tokenIds = [];

    private string $password;

    public function handle(): int
    {
        if (app()->environment('production') && ! $this->option('force')) {
            $this->error('Refusing to load demo data when APP_ENV=production. Use --force if you really mean it.');

            return self::FAILURE;
        }

        $started = microtime(true);
        $this->password = (string) config('platform.demo.staff_password');

        // Nothing may really be sent and nothing may wait for a queue worker.
        config(['queue.default' => 'sync']);
        $this->laravel->bind(SmsGateway::class, LogSmsGateway::class);
        $real = now()->toImmutable();

        try {
            $this->step('Base data', fn () => $this->callSilent('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true]));
            $this->step('Staff accounts', fn () => $this->staff());
            $this->step('Store settings and pages', fn () => $this->settings());
            Cache::flush();   // nothing later may read settings cached before this run
            $this->step('Catalogue (categories, brands, products, images, opening stock)', function (): void {
                $catalog = new DemoCatalogBuilder(new DemoImages, (string) config('platform.demo.photos_dir'));
                $catalog->build();
                $this->catalog = $catalog;
                $this->line("    {$catalog->created} new product(s), {$catalog->withPhotos} with photos from ".config('platform.demo.photos_dir'));
            });
            $this->step('Banners and home sections', fn () => $this->cms());
            $this->step('Coupons', fn () => $this->coupons());

            $orders = new DemoOrders(new DemoApi, $this->bearer, $real, fn (string $m) => $this->line('    '.$m));
            $this->step('Customers and addresses', fn () => $orders->customers());
            $this->step('Orders, shipments and payments', fn () => $orders->orders());
            $this->step('Returns, refunds, reviews and support tickets', fn () => $orders->afterSales());
            $this->step('Blocked customer and phone', fn () => $orders->blocks());
            $orders->cleanup();
        } finally {
            Carbon::setTestNow();
            if ($this->tokenIds !== []) {
                DB::table('personal_access_tokens')->whereIn('id', $this->tokenIds)->delete();
            }
            Cache::flush();
        }

        $this->summary(round(microtime(true) - $started, 1));

        return self::SUCCESS;
    }

    public ?DemoCatalogBuilder $catalog = null;

    private function step(string $label, callable $work): void
    {
        $t = microtime(true);
        $this->info($label.' ...');
        $work();
        $this->line(sprintf('    done in %.1fs', microtime(true) - $t));
    }

    private function token(Staff $staff): string
    {
        $token = $staff->createToken('demo-seed');
        $this->tokenIds[] = $token->accessToken->id;

        return $token->plainTextToken;
    }

    private function staff(): void
    {
        foreach (self::STAFF as $email => [$name, $role]) {
            $staff = Staff::query()->where('email', $email)->first() ?? new Staff(['email' => $email]);
            $staff->fill(['name' => $name, 'password' => $this->password, 'is_active' => true])->save();
            if (! $staff->hasRole($role)) {
                $staff->assignRole($role);
            }
            $this->bearer[$role] = $this->token($staff);
        }

        $super = Staff::query()->whereHas('roles', fn ($q) => $q->where('name', 'super-admin'))->orderBy('id')->first();
        if ($super === null) {
            $super = Staff::create(['name' => 'Demo Super Admin', 'email' => 'super@demo.test', 'password' => $this->password]);
            $super->assignRole('super-admin');
        }
        $this->bearer['super-admin'] = $this->token($super);
        foreach (self::ACTING_ROLES as $role) {
            $this->bearer[$role] ??= $this->bearer['super-admin'];
        }
        $this->superAdmin = $super;
    }

    public ?Staff $superAdmin = null;

    private function settings(): void
    {
        Settings::setMany(DemoContent::settings(), $this->superAdmin);

        // The three delivery zones at their published prices (the demo pages quote them).
        foreach (['inside_dhaka' => 6000, 'dhaka_suburbs' => 10000, 'outside_dhaka' => 12000] as $code => $poisha) {
            $zone = DeliveryZone::query()->where('code', $code)->first();
            if ($zone !== null && $zone->base_fee->poisha !== $poisha) {
                app(UpdateDeliveryZone::class)->handle($zone, ['base_fee' => $poisha]);
            }
        }

        foreach (DemoContent::pages() as $slug => [$en, $bn]) {
            $page = Page::query()->where('slug', $slug)->first();
            if ($page !== null && (str_contains($page->body_en, 'is a placeholder') || str_contains($page->body_bn, 'অস্থায়ী'))) {
                app(UpdatePage::class)->handle($page, [
                    'body_en' => $en, 'body_bn' => $bn,
                    'meta_title' => $page->title_en.' | Vivacom Shop',
                    'meta_description' => mb_substr(trim(strip_tags($en)), 0, 160),
                ]);
            }
        }
    }

    private function cms(): void
    {
        $images = new DemoImages;
        $now = now();
        // Product photos for the banner artwork; without them the banners fall back to drawn cards with lettering.
        $dir = (string) config('platform.demo.photos_dir');
        $photos = function (array $slugs) use ($dir): array {
            $files = [];
            foreach ($slugs as $slug) {
                $found = glob("{$dir}/{$slug}/*.{jpg,jpeg,png,webp}", GLOB_BRACE) ?: [];
                sort($found, SORT_NATURAL);
                if ($found !== []) {
                    $files[] = $found[0];
                }
            }

            return $files;
        };
        $art = [
            'mobiles-tablets' => ['xiaomi-redmi-note-13', 'samsung-galaxy-s24-fe', 'samsung-galaxy-tab-a9'],
            'audio-wearables' => ['jbl-tune-235nc-tws', 'sony-wh-ch520-wireless-headphones', 'samsung-galaxy-watch6'],
            'mens-fashion' => ['aarong-check-shirt', 'aarong-evening-gown', 'aarong-leather-handbag'],
            'laptops-computers' => ['hp-22-full-hd-ips-monitor', 'lenovo-ideapad-slim-3-core-i5', 'walton-tamarind-ex-core-i5'],
            'home-lifestyle' => ['aarong-three-seat-sofa'],
            'beauty-personal-care' => ['aarong-noir-eau-de-parfum'],
        ];
        $picture = function (string $pal, string $en, string $sub, int $w, int $h, int $variant, string $align = 'center') use ($images, $photos, $art) {
            $files = $photos($art[$pal] ?? []);
            if ($align === 'center' && $w < $h * 2 && count($files) > 1) {
                $files = [$files[1]];   // a square (mobile) slide shows the middle product only
            }

            return $files !== [] ? $images->bannerArt($pal, $files, $w, $h, $variant, $align) : $images->banner($pal, $en, $sub, $w, $h, $variant);
        };
        $hero = [
            ['mobiles-tablets', 'Latest smartphones, best prices', 'Official warranty, free delivery over ৳5,000', 'সেরা দামে সর্বশেষ স্মার্টফোন', 'অফিশিয়াল ওয়ারেন্টি, ৫,০০০ টাকার উপরে ফ্রি ডেলিভারি', '/products?category=smartphones', 'Shop phones', 'ফোন কিনুন'],
            ['audio-wearables', 'Sound that moves you', 'Earbuds, speakers and watches up to 18% off', 'গানের সঙ্গে চলুন', 'ইয়ারবাড, স্পিকার ও ওয়াচে ১৮% পর্যন্ত ছাড়', '/products?category=audio-wearables', 'Explore audio', 'অডিও দেখুন'],
            ['mens-fashion', 'Eid collection is here', 'Shirts, dresses and more from Aarong', 'ঈদ কালেকশন এসে গেছে', 'আড়ংয়ের শার্ট, ড্রেস ও আরও অনেক কিছু', '/products?category=mens-fashion', 'Shop fashion', 'ফ্যাশন দেখুন'],
            ['laptops-computers', 'Work and study, upgraded', 'Laptops and monitors with brand warranty', 'কাজ ও পড়াশোনা হোক আরও দ্রুত', 'ব্র্যান্ড ওয়ারেন্টিসহ ল্যাপটপ ও মনিটর', '/products?category=laptops-computers', 'View laptops', 'ল্যাপটপ দেখুন'],
        ];
        foreach ($hero as $i => [$pal, $en, $sub, $bn, $subBn, $link, $cta, $ctaBn]) {
            if (Banner::query()->where('placement', 'hero')->where('title_en', $en)->exists()) {
                continue;
            }
            app(CreateBanner::class)->handle([
                'placement' => 'hero', 'title_en' => $en, 'title_bn' => $bn, 'subtitle_en' => $sub, 'subtitle_bn' => $subBn,
                'cta_label_en' => $cta, 'cta_label_bn' => $ctaBn, 'link_url' => $link, 'sort_order' => $i + 1,
                'image_desktop_path' => $picture($pal, $en, $sub, 1600, 600, $i)->path,
                'image_mobile_path' => $picture($pal, $en, $sub, 800, 800, $i)->path,
                'is_active' => true,
            ]);
        }
        $promo = [
            ['home-lifestyle', 'Home essentials', 'Kitchen and furniture deals', 'ঘরের প্রয়োজনীয় জিনিস', 'কিচেন ও আসবাবপত্রে অফার', '/products?category=home-lifestyle'],
            ['beauty-personal-care', 'Beauty picks', 'Authentic Nivea and Philips', 'বিউটি পিক্স', 'আসল নিভিয়া ও ফিলিপস', '/products?category=beauty-personal-care'],
        ];
        foreach ($promo as $i => [$pal, $en, $sub, $bn, $subBn, $link]) {
            if (Banner::query()->where('placement', 'promo')->where('title_en', $en)->exists()) {
                continue;
            }
            app(CreateBanner::class)->handle([
                'placement' => 'promo', 'title_en' => $en, 'title_bn' => $bn, 'subtitle_en' => $sub, 'subtitle_bn' => $subBn,
                'link_url' => $link, 'sort_order' => $i + 1, 'is_active' => true,
                'image_desktop_path' => $picture($pal, $en, $sub, 800, 400, $i + 1, 'right')->path,
            ]);
        }
        if (! Banner::query()->where('placement', 'strip')->exists()) {
            app(CreateBanner::class)->handle([
                'placement' => 'strip', 'title_en' => 'Cash on delivery everywhere', 'title_bn' => 'সারাদেশে ক্যাশ অন ডেলিভারি',
                'subtitle_en' => '7-day returns on eligible items', 'subtitle_bn' => 'যোগ্য পণ্যে ৭ দিনের রিটার্ন', 'link_url' => '/pages/delivery-policy', 'sort_order' => 1, 'is_active' => true,
                'image_desktop_path' => $images->banner('tv-home-appliances', 'Cash on delivery everywhere', '7-day returns on eligible items', 1600, 200, 0)->path,
            ]);
        }

        $cat = fn (string $slug) => (int) Category::query()->where('slug', $slug)->value('id');
        $deals = DB::table('product_variants')->join('products', 'products.id', '=', 'product_variants.product_id')
            ->where('products.status', 'active')->whereNull('products.deleted_at')->where('product_variants.regular_price', '>', DB::raw('product_variants.selling_price'))
            ->selectRaw('products.id, max((product_variants.regular_price - product_variants.selling_price) / product_variants.regular_price) as pct')
            ->groupBy('products.id')->orderByDesc('pct')->limit(8)->pluck('products.id')->map(fn ($id) => (int) $id)->all();
        $sections = [
            ['category_grid', 'Shop by category', 'ক্যাটেগরি অনুযায়ী কিনুন', ['category_ids' => array_map($cat, array_keys(DemoCatalogData::CATEGORIES))]],
            ['featured', 'Featured products', 'বাছাই করা পণ্য', ['limit' => 8]],
            ['manual_products', 'Hot deals', 'হট ডিল', ['product_ids' => $deals]],
            ['new_arrivals', 'New arrivals', 'নতুন পণ্য', ['limit' => 8]],
            ['category_products', 'Smartphones', 'স্মার্টফোন', ['category_id' => $cat('smartphones'), 'limit' => 8]],
            ['category_products', 'Shirts', 'শার্ট', ['category_id' => $cat('panjabi-shirts'), 'limit' => 6]],
            ['best_selling', 'Best sellers', 'সেরা বিক্রিত', ['limit' => 8]],
        ];
        foreach ($sections as $i => [$type, $en, $bn, $config]) {
            if ($type === 'manual_products' && $deals === []) {
                continue;
            }
            if (HomeSection::query()->where('title_en', $en)->exists()) {
                continue;
            }
            app(CreateHomeSection::class)->handle(['type' => $type, 'title_en' => $en, 'title_bn' => $bn, 'config' => $config, 'sort_order' => $i + 1, 'is_active' => true]);
        }
    }

    private function coupons(): void
    {
        (new DemoCouponSeeder)->run();
        Coupon::query()->whereIn('code', ['WELCOME200', 'EID10', 'FREESHIP'])->where('ends_at', '<', now()->addDays(60))->update(['ends_at' => now()->addYear()->endOfDay()]);

        $smartphones = (int) Category::query()->where('slug', 'smartphones')->value('id');
        $extra = [
            ['code' => 'SMART15', 'name_en' => '15% off smartphones', 'name_bn' => 'স্মার্টফোনে ১৫% ছাড়', 'description_en' => '15% off any smartphone, up to ৳2,000, on orders above ৳5,000',
                'description_bn' => 'স্মার্টফোনে ১৫% ছাড়, সর্বোচ্চ ২,০০০ টাকা, ৫,০০০ টাকার অধিক অর্ডারে', 'type' => 'percentage', 'value_bps' => 1500, 'max_discount_amount' => 200000,
                'min_order_amount' => 500000, 'is_public' => true, 'is_active' => true, 'ends_at' => now()->addMonths(3)->endOfDay()->toDateTimeString(), 'category_ids' => [$smartphones]],
            ['code' => 'OLDDEAL20', 'name_en' => 'Old deal: 20% off', 'name_bn' => 'পুরনো অফার: ২০% ছাড়', 'description_en' => 'An expired coupon, to see how the cart refuses it', 'description_bn' => 'মেয়াদোত্তীর্ণ কুপন',
                'type' => 'percentage', 'value_bps' => 2000, 'min_order_amount' => 100000, 'is_public' => false, 'is_active' => true, 'ends_at' => now()->subDays(10)->toDateTimeString()],
        ];
        foreach ($extra as $data) {
            if (! Coupon::query()->where('code', $data['code'])->exists()) {
                app(CreateCoupon::class)->handle($data);
            }
        }
    }

    private function summary(float $seconds): void
    {
        $count = fn (string $table, ?callable $q = null) => $q ? $q(DB::table($table))->count() : DB::table($table)->count();
        $rows = [
            ['Categories', $count('categories')], ['Brands', $count('brands')], ['Products', $count('products')], ['Variants', $count('product_variants')],
            ['Product images', $count('product_images')], ['Stock movements', $count('stock_movements')],
            ['Banners', $count('banners')], ['Home sections', $count('home_sections')], ['Coupons', $count('coupons')],
            ['Staff', $count('staff')], ['Customers', $count('customers')], ['Addresses', $count('customer_addresses')],
            ['Orders', $count('orders')], ['  pending confirmation', $count('orders', fn ($q) => $q->where('status', 'pending_confirmation'))],
            ['  confirmed / processing', $count('orders', fn ($q) => $q->whereIn('status', ['confirmed', 'processing']))],
            ['  completed', $count('orders', fn ($q) => $q->where('status', 'completed'))], ['  cancelled', $count('orders', fn ($q) => $q->where('status', 'cancelled'))],
            ['Shipments', $count('shipments')], ['Payments', $count('payments')], ['Returns', $count('returns')], ['Refunds', $count('refunds')],
            ['Reviews', $count('product_reviews')], ['Support tickets', $count('support_tickets')], ['Customer notifications', $count('customer_notifications')],
        ];
        $this->newLine();
        $this->table(['Entity', 'Count'], $rows);

        $this->info('Staff sign-in (admin panel): password = '.$this->password);
        $staff = [];
        foreach (self::STAFF as $email => [$name, $role]) {
            $staff[] = [$email, $role, $name];
        }
        $staff[] = ['admin@example.com', 'super-admin', 'Existing super admin (its own password)'];
        $this->table(['Email', 'Role', 'Name'], $staff);

        $customers = DB::table('customers')->where(fn ($q) => $q->where('phone', 'like', '880170000%')->orWhere('phone', '8801712345678'))->orderBy('id')->get(['phone', 'name', 'status']);
        $this->info('Customer sign-in: phone + OTP (123456 where OTP_FIXED_CODE is honoured: APP_ENV local or testing)');
        $this->table(['Phone', 'Name', 'Status'], $customers->map(fn ($c) => [BdPhone::local($c->phone), $c->name, $c->status])->all());
        $this->line('Demo guest phones: 01700000101 to 01700000106. Blocked phone: 01700000199.');
        $this->info("Done in {$seconds}s.");
    }
}
