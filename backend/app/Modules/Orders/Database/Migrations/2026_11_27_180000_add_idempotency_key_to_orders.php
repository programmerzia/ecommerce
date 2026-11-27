<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The place-order idempotency fingerprint (sha256 of owner scope + Idempotency-Key). The HTTP middleware frees
 * its key record when a response is 5xx, so after a failure that happens once the order has committed a retry
 * would place a second order; the unique value here lets place-order find the first one instead.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->char('idempotency_key_hash', 64)->nullable()->unique()->after('order_number');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key_hash']);
            $table->dropColumn('idempotency_key_hash');
        });
    }
};
