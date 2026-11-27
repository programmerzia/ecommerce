<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Couriers, area mappings, delivery rate rules, shipments with their items and tracking events, the courier
 * webhook inbox and COD settlements. DATABASE.md §11, ADR-012, ADR-013.
 *
 * Built and written today (SHP-01, SHP-11): `couriers` (the `manual` row), `shipments`, `shipment_items`,
 * `shipment_tracking_events`. The others are the agreed shape for SHP-02 onward and stay empty until then.
 * Financial and tracking rows are never deleted (restrict).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('couriers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 30)->unique();          // manual, steadfast, pathao, redx
            $table->string('name', 100);
            $table->boolean('is_enabled')->default(true);
            $table->unsignedInteger('cod_fee_bps')->default(0);
            $table->json('config')->nullable();            // non-secret settings; credentials come from env
            $table->timestamps();
        });

        Schema::create('courier_areas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('courier_id')->constrained('couriers')->restrictOnDelete();
            $table->unsignedInteger('upazila_id');          // upazilas.id is an unsigned int (the official geo code)
            $table->string('courier_city_id', 50)->nullable();
            $table->string('courier_zone_id', 50)->nullable();
            $table->string('courier_area_id', 50)->nullable();
            $table->timestamps();

            $table->unique(['courier_id', 'upazila_id']);
            $table->foreign('upazila_id')->references('id')->on('upazilas')->restrictOnDelete();
        });

        Schema::create('delivery_rate_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('delivery_zone_id')->constrained('delivery_zones')->restrictOnDelete();
            $table->unsignedInteger('min_weight_grams');
            $table->unsignedInteger('max_weight_grams');
            $table->decimal('fee', 12, 2);
            $table->timestamps();

            $table->index(['delivery_zone_id', 'min_weight_grams']);
        });

        Schema::create('shipments', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->foreignId('vendor_order_id')->constrained('vendor_orders')->restrictOnDelete();
            $table->foreignId('courier_id')->constrained('couriers')->restrictOnDelete();
            $table->string('courier_name', 100);           // display name: the real courier for `manual`, the courier's name otherwise
            $table->string('consignment_id', 100);
            $table->string('tracking_url', 500)->nullable();
            $table->string('status', 30);
            $table->decimal('cod_amount', 12, 2)->default(0);
            $table->decimal('delivery_fee', 12, 2)->default(0);
            $table->decimal('cod_fee', 12, 2)->default(0);
            $table->unsignedInteger('weight_grams')->nullable();
            $table->string('note', 500)->nullable();       // internal, staff only
            $table->timestamp('booked_at');
            $table->timestamp('picked_up_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('returned_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->unique(['courier_id', 'courier_name', 'consignment_id']);
            $table->index('order_id');
            $table->index('vendor_order_id');
            $table->index(['status', 'updated_at']);        // status sync polling (SHP-06)
        });
        DB::statement('ALTER TABLE shipments ADD CONSTRAINT shipments_amounts_check CHECK (cod_amount >= 0 AND delivery_fee >= 0 AND cod_fee >= 0)');

        Schema::create('shipment_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->restrictOnDelete();
            $table->foreignId('order_item_id')->constrained('order_items')->restrictOnDelete();
            $table->unsignedBigInteger('variant_id');      // snapshot of the order item's variant: what a return restocks
            $table->unsignedInteger('quantity');
            $table->timestamps();

            $table->unique(['shipment_id', 'order_item_id']);
            $table->index('order_item_id');
        });
        DB::statement('ALTER TABLE shipment_items ADD CONSTRAINT shipment_items_quantity_check CHECK (quantity > 0)');

        // Append-only.
        Schema::create('shipment_tracking_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->restrictOnDelete();
            $table->string('status', 30);
            $table->string('courier_status_raw', 100)->nullable();
            $table->string('message', 500)->nullable();    // internal: a staff note or the courier's text
            $table->timestamp('occurred_at');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['shipment_id', 'id']);
        });

        // Inbox, append-only apart from processed_at/result. Same shape as payment_callback_events.
        Schema::create('courier_webhook_events', function (Blueprint $table) {
            $table->id();
            $table->string('courier', 30);
            $table->string('event_key', 191);
            $table->json('payload');
            $table->boolean('signature_valid')->default(false);
            $table->timestamp('received_at')->useCurrent();
            $table->timestamp('processed_at')->nullable();
            $table->string('result', 50)->nullable();

            $table->unique(['courier', 'event_key']);
            $table->index('processed_at');
        });

        Schema::create('cod_settlements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('courier_id')->constrained('couriers')->restrictOnDelete();
            $table->string('reference', 100);
            $table->date('period_start');
            $table->date('period_end');
            $table->decimal('expected_amount', 12, 2)->default(0);
            $table->decimal('collected_amount', 12, 2)->default(0);
            $table->decimal('courier_charges', 12, 2)->default(0);
            $table->decimal('adjustments', 12, 2)->default(0);
            $table->decimal('net_amount', 12, 2)->default(0);
            $table->string('status', 20)->default('draft');   // draft, reconciled, disputed, settled
            $table->timestamp('settled_at')->nullable();
            $table->timestamps();

            $table->unique(['courier_id', 'reference']);
        });

        Schema::create('cod_settlement_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cod_settlement_id')->constrained('cod_settlements')->restrictOnDelete();
            $table->foreignId('shipment_id')->unique()->constrained('shipments')->restrictOnDelete();
            $table->decimal('expected', 12, 2);
            $table->decimal('collected', 12, 2);
            $table->decimal('delivery_fee', 12, 2)->default(0);
            $table->decimal('cod_fee', 12, 2)->default(0);
            $table->decimal('difference', 12, 2)->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cod_settlement_items');
        Schema::dropIfExists('cod_settlements');
        Schema::dropIfExists('courier_webhook_events');
        Schema::dropIfExists('shipment_tracking_events');
        Schema::dropIfExists('shipment_items');
        Schema::dropIfExists('shipments');
        Schema::dropIfExists('delivery_rate_rules');
        Schema::dropIfExists('courier_areas');
        Schema::dropIfExists('couriers');
    }
};
