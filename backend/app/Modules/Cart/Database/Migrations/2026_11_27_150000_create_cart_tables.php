<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Carts, cart lines and wishlist. DATABASE.md §8, ADR-011.
 *
 * Invariants the database enforces: a cart has exactly one owner (a customer or a hashed guest token),
 * a customer has at most one cart, a variant appears at most once per cart (so two concurrent adds of
 * the same variant can never create two lines), quantity is positive, a product is wishlisted once per
 * customer. Carts store no totals and no stock: prices come live from Catalog.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->nullable()->unique()->constrained('customers')->cascadeOnDelete();
            $table->char('guest_token_hash', 64)->nullable()->unique();   // sha256 of the X-Guest-Token
            $table->string('coupon_code', 40)->nullable();
            $table->timestamp('last_activity_at')->useCurrent();
            $table->timestamps();

            $table->index(['customer_id', 'last_activity_at']);           // guest prune: customer_id IS NULL AND last_activity_at < ?
        });
        DB::statement('ALTER TABLE carts ADD CONSTRAINT carts_one_owner CHECK ((customer_id IS NULL) <> (guest_token_hash IS NULL))');

        Schema::create('cart_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cart_id')->constrained('carts')->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price_at_add', 12, 2);
            $table->timestamps();

            $table->unique(['cart_id', 'variant_id']);
            $table->index('variant_id');
        });
        DB::statement('ALTER TABLE cart_items ADD CONSTRAINT cart_items_quantity_positive CHECK (quantity > 0)');

        Schema::create('wishlist_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['customer_id', 'product_id']);
            $table->index('product_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wishlist_items');
        Schema::dropIfExists('cart_items');
        Schema::dropIfExists('carts');
    }
};
