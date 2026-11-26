<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Inventory: locations, the two stock counters per variant per location, reservations and the
 * append-only movement ledger. DATABASE.md §6, ADR-013.
 *
 * The database itself refuses an oversold counter: both counters are unsigned and a CHECK keeps
 * `reserved <= on_hand`. The StockLedger writes them only with conditional single-statement UPDATEs.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_locations', function (Blueprint $table) {
            $table->id();
            $table->string('code', 30)->unique();            // MAIN
            $table->string('name');
            $table->string('address', 500)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('inventories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->foreignId('location_id')->constrained('inventory_locations')->restrictOnDelete();
            $table->unsignedInteger('on_hand')->default(0);
            $table->unsignedInteger('reserved')->default(0);
            $table->unsignedInteger('low_stock_threshold')->nullable();   // null = the store default (INV-06)
            $table->timestamps();

            $table->unique(['variant_id', 'location_id']);
            $table->index('location_id');
        });

        DB::statement('ALTER TABLE inventories ADD CONSTRAINT inventories_reserved_check CHECK (reserved <= on_hand)');

        Schema::create('stock_reservations', function (Blueprint $table) {
            $table->id();
            // Who holds the stock, e.g. ('order', '<order public id>'). Not a foreign key: the holder
            // (Orders) is built later and may reserve before its own row exists (APP_FLOW §8).
            $table->string('reference_type', 40);
            $table->string('reference_id', 64);
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->foreignId('location_id')->constrained('inventory_locations')->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->string('status', 30)->default('active');   // active, committed, released, expired (ReservationStatus)
            $table->timestamp('expires_at')->nullable();         // null = no expiry (COD)
            $table->timestamp('resolved_at')->nullable();        // when it left `active`
            $table->timestamps();

            // A reference holds at most one ACTIVE reservation per variant and location.
            $table->unsignedTinyInteger('active_flag')->nullable()->storedAs("IF(status = 'active', 1, NULL)");
            $table->unique(['reference_type', 'reference_id', 'variant_id', 'location_id', 'active_flag'], 'stock_reservations_active_unique');

            $table->index(['status', 'expires_at']);
            $table->index('variant_id');
        });

        DB::statement('ALTER TABLE stock_reservations ADD CONSTRAINT stock_reservations_quantity_check CHECK (quantity > 0)');

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
            $table->foreignId('location_id')->constrained('inventory_locations')->restrictOnDelete();
            $table->string('type', 30);                          // StockMovementType
            // Signed changes to each counter, so SUM(on_hand_delta) = on_hand and SUM(reserved_delta) = reserved.
            $table->integer('on_hand_delta');
            $table->integer('reserved_delta');
            $table->unsignedInteger('on_hand_after');
            $table->unsignedInteger('reserved_after');
            $table->foreignId('reservation_id')->nullable()->constrained('stock_reservations')->restrictOnDelete();
            $table->string('reference_type', 40)->nullable();
            $table->string('reference_id', 64)->nullable();
            $table->foreignId('staff_id')->nullable()->constrained('staff')->restrictOnDelete();
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();       // append-only: no updated_at

            $table->index(['variant_id', 'location_id', 'id']);  // history per variant
            $table->index(['reference_type', 'reference_id']);
            $table->index(['type', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('stock_reservations');
        Schema::dropIfExists('inventories');
        Schema::dropIfExists('inventory_locations');
    }
};
