<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Returns (RET-01..03). DATABASE.md §12, ADR-012 (return machine), APP_FLOW §7.4. Amounts are computed from the
 * order item snapshot by the server and frozen here; financial rows restrict deletes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('returns', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('return_number', 20)->unique();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->char('order_public_id', 26);                // snapshot, for links
            $table->string('order_number', 20);                  // snapshot, for search and lists
            $table->foreignId('customer_id')->nullable()->constrained('customers')->restrictOnDelete();   // null = guest
            $table->char('customer_phone', 13);                 // snapshot of the order phone
            $table->string('status', 30);                       // Returns\Contracts\ReturnStatus
            $table->string('refund_method', 20);                // customer's preference: bkash, nagad, bank
            $table->string('refund_account_number', 40);
            $table->string('refund_account_name', 150)->nullable();
            $table->string('refund_bank_name', 150)->nullable();
            $table->decimal('items_refund_total', 12, 2)->default(0);
            $table->decimal('delivery_refund', 12, 2)->default(0);
            $table->decimal('refund_total', 12, 2)->default(0);  // items + delivery
            $table->string('review_note', 500)->nullable();     // approve / reject / cancel note
            $table->foreignId('reviewed_by')->nullable()->constrained('staff')->restrictOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('received_by')->nullable()->constrained('staff')->restrictOnDelete();
            $table->timestamp('received_at')->nullable();
            $table->timestamp('refunded_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
            $table->index('order_id');
            $table->index(['customer_id', 'created_at']);
            $table->index('customer_phone');
        });
        DB::statement('ALTER TABLE returns ADD CONSTRAINT returns_amounts_check CHECK (
            items_refund_total >= 0 AND delivery_refund >= 0 AND refund_total = items_refund_total + delivery_refund)');

        Schema::create('return_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('return_id')->constrained('returns')->restrictOnDelete();
            $table->foreignId('order_item_id')->constrained('order_items')->restrictOnDelete();
            $table->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();   // snapshot, for the restock
            $table->string('sku', 64);
            $table->string('name_en');
            $table->string('name_bn');
            $table->string('variant_label_en')->default('');
            $table->string('variant_label_bn')->default('');
            $table->unsignedInteger('quantity');                  // requested
            $table->string('reason_code', 30);                    // Returns\Support\ReturnReason
            $table->string('note', 500)->nullable();
            $table->unsignedInteger('resellable_quantity')->default(0);   // set at receive
            $table->unsignedInteger('damaged_quantity')->default(0);
            $table->decimal('refund_amount', 12, 2)->default(0);  // estimate at request, final at receive
            $table->timestamps();

            $table->unique(['return_id', 'order_item_id']);
            $table->index('order_item_id');
        });
        DB::statement('ALTER TABLE return_items ADD CONSTRAINT return_items_quantities_check CHECK (
            quantity > 0 AND resellable_quantity + damaged_quantity <= quantity AND refund_amount >= 0)');

        Schema::create('return_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('return_id')->constrained('returns')->restrictOnDelete();
            $table->string('path');
            $table->timestamps();

            $table->index('return_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('return_images');
        Schema::dropIfExists('return_items');
        Schema::dropIfExists('returns');
    }
};
