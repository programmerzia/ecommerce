<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * VAT decided as a setting (CONTEXT §6 #4): each order freezes whether its prices included VAT and at what rate,
 * so a past invoice never reads the live setting. Inclusive VAT is reported in `tax_total` but is already inside
 * the prices, so the totals CHECK adds `tax_total` only for VAT-exclusive orders. Existing orders were priced
 * exclusive (at 0%), so the column defaults to false.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('tax_inclusive')->default(false)->after('grand_total');
            $table->unsignedInteger('vat_rate_bp')->default(0)->after('tax_inclusive');
        });

        DB::statement('ALTER TABLE orders DROP CHECK orders_totals_check');
        DB::statement('ALTER TABLE orders ADD CONSTRAINT orders_totals_check CHECK (
            grand_total = subtotal - discount_total + delivery_charge + (CASE WHEN tax_inclusive THEN 0 ELSE tax_total END)
            AND subtotal >= 0 AND discount_total >= 0 AND discount_total <= subtotal
            AND delivery_charge >= 0 AND tax_total >= 0)');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE orders DROP CHECK orders_totals_check');
        DB::statement('ALTER TABLE orders ADD CONSTRAINT orders_totals_check CHECK (
            grand_total = subtotal - discount_total + delivery_charge + tax_total
            AND subtotal >= 0 AND discount_total >= 0 AND discount_total <= subtotal
            AND delivery_charge >= 0 AND tax_total >= 0)');

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['tax_inclusive', 'vat_rate_bp']);
        });
    }
};
