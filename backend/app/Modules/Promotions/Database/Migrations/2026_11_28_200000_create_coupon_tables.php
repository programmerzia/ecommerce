<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * PRM-01 coupons, their product/category scopes and one redemption per order that used one. DATABASE.md §7.
 * `used_count` is only ever changed by a conditional single-statement UPDATE (PRM-03); the CHECK keeps it inside
 * the limit whatever the code does.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();                         // stored upper case
            $table->string('name_en', 150);
            $table->string('name_bn', 150);
            $table->string('description_en', 500)->nullable();
            $table->string('description_bn', 500)->nullable();
            $table->string('type', 20);                                   // fixed | percentage | free_delivery
            $table->decimal('value', 12, 2)->nullable();                  // fixed: the amount off
            $table->unsignedSmallInteger('value_bps')->nullable();        // percentage: 1000 = 10%
            $table->decimal('max_discount_amount', 12, 2)->nullable();    // percentage: the cap
            $table->decimal('min_order_amount', 12, 2)->default(0);       // compared with the cart subtotal
            $table->unsignedInteger('usage_limit')->nullable();           // null = unlimited
            $table->unsignedInteger('usage_limit_per_customer')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->boolean('first_order_only')->default(false);
            $table->boolean('is_public')->default(false);                 // listed by GET /coupons
            $table->boolean('is_active')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamps();

            $table->index(['is_active', 'is_public', 'ends_at']);
        });

        DB::statement('ALTER TABLE coupons ADD CONSTRAINT coupons_usage_check CHECK (usage_limit IS NULL OR used_count <= usage_limit)');

        Schema::create('coupon_scopes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained('coupons')->cascadeOnDelete();
            $table->string('scope_type', 20);                             // product | category
            $table->unsignedBigInteger('scope_id');                       // products.id or categories.id (no FK: polymorphic)
            $table->unique(['coupon_id', 'scope_type', 'scope_id']);
            $table->index(['scope_type', 'scope_id']);
        });

        Schema::create('coupon_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained('coupons')->restrictOnDelete();
            $table->foreignId('order_id')->unique()->constrained('orders')->restrictOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->char('phone', 13);                                    // normalised 8801XXXXXXXXX: the per-customer limit counts by it
            $table->decimal('discount_amount', 12, 2);                    // item discount on the order
            $table->decimal('delivery_discount', 12, 2)->default(0);      // delivery fee waived by a free_delivery coupon
            $table->timestamp('released_at')->nullable();                 // the order was cancelled and the use given back
            $table->timestamps();

            $table->index(['coupon_id', 'phone']);
            $table->index(['coupon_id', 'customer_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('coupon_scopes');
        Schema::dropIfExists('coupons');
    }
};
