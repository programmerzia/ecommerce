<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Orders, vendor orders, frozen items and address, status history, staff notes. DATABASE.md §9, ADR-012,
 * ADR-014, ADR-016.
 *
 * The database backs up the totals invariant: grand_total = subtotal - discount_total + delivery_charge +
 * tax_total (orders), line_total = unit_price x quantity (items), nothing negative. `subtotal =
 * sum(line_total)` spans rows, so it is checked by OrderWriter and by tests. Financial rows restrict deletes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('order_number', 20)->unique();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->restrictOnDelete();
            $table->string('customer_name', 150);
            $table->char('customer_phone', 13);
            $table->string('customer_email', 150)->nullable();
            $table->string('status', 30);
            $table->string('payment_method', 20);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_total', 12, 2)->default(0);
            $table->decimal('delivery_charge', 12, 2)->default(0);
            $table->decimal('tax_total', 12, 2)->default(0);
            $table->decimal('grand_total', 12, 2);
            $table->string('coupon_code', 40)->nullable();
            $table->string('delivery_zone_code', 30);
            $table->string('channel', 10)->default('web');
            $table->string('customer_note', 500)->nullable();
            $table->timestamp('placed_at');
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 500)->nullable();
            $table->timestamps();

            $table->index(['status', 'placed_at']);
            $table->index('customer_phone');
            $table->index(['customer_id', 'placed_at']);
        });
        DB::statement('ALTER TABLE orders ADD CONSTRAINT orders_totals_check CHECK (
            grand_total = subtotal - discount_total + delivery_charge + tax_total
            AND subtotal >= 0 AND discount_total >= 0 AND discount_total <= subtotal
            AND delivery_charge >= 0 AND tax_total >= 0)');

        Schema::create('vendor_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->foreignId('vendor_id')->constrained('vendors')->restrictOnDelete();
            $table->string('sub_order_number', 24)->unique();
            $table->string('status', 30);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_total', 12, 2)->default(0);
            $table->decimal('delivery_charge', 12, 2)->default(0);
            $table->decimal('tax_total', 12, 2)->default(0);
            $table->unsignedInteger('commission_bps')->default(0);
            $table->decimal('commission_amount', 12, 2)->default(0);
            $table->decimal('net_payable', 12, 2);
            $table->timestamps();

            $table->unique(['order_id', 'vendor_id']);
            $table->index(['vendor_id', 'status']);
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->foreignId('vendor_order_id')->constrained('vendor_orders')->restrictOnDelete();
            // References for reporting only; an order never joins them to render.
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->string('sku', 64);
            $table->string('name_en');
            $table->string('name_bn');
            $table->string('variant_label_en')->default('');
            $table->string('variant_label_bn')->default('');
            $table->string('image_path')->nullable();   // order-owned copy: orders/{order public id}/{file}
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 12, 2);
            $table->decimal('purchase_cost', 12, 2)->nullable();
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('tax_amount', 12, 2)->default(0);
            $table->decimal('line_total', 12, 2);
            $table->unsignedInteger('returned_quantity')->default(0);
            $table->timestamps();

            $table->index('variant_id');
            $table->index('product_id');
        });
        DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_amounts_check CHECK (
            quantity > 0 AND line_total = unit_price * quantity AND unit_price >= 0
            AND discount_amount >= 0 AND discount_amount <= line_total AND tax_amount >= 0
            AND returned_quantity <= quantity)');

        Schema::create('order_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained('orders')->restrictOnDelete();
            $table->string('recipient_name', 150);
            $table->char('phone', 13);
            $table->unsignedSmallInteger('division_id');
            $table->unsignedSmallInteger('district_id');
            $table->unsignedInteger('upazila_id');
            $table->string('division_name_en');
            $table->string('division_name_bn');
            $table->string('district_name_en');
            $table->string('district_name_bn');
            $table->string('upazila_name_en');
            $table->string('upazila_name_bn');
            $table->string('address_line', 500);
            $table->string('landmark', 255)->nullable();
            $table->timestamps();

            $table->foreign('division_id')->references('id')->on('divisions')->restrictOnDelete();
            $table->foreign('district_id')->references('id')->on('districts')->restrictOnDelete();
            $table->foreign('upazila_id')->references('id')->on('upazilas')->restrictOnDelete();
        });

        // Append-only: insert, never update or delete.
        Schema::create('order_status_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->string('machine', 20);                  // order, payment, shipment, return
            $table->string('from_status', 30)->nullable();  // null for the first row of a machine
            $table->string('to_status', 30);
            $table->string('actor_type', 20);               // customer (id null = guest), staff, system
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['order_id', 'id']);
        });

        Schema::create('order_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->foreignId('staff_id')->constrained('staff')->restrictOnDelete();
            $table->text('body');
            $table->timestamps();

            $table->index(['order_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_notes');
        Schema::dropIfExists('order_status_history');
        Schema::dropIfExists('order_addresses');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('vendor_orders');
        Schema::dropIfExists('orders');
    }
};
