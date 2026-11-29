<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * PAY-08: a manual refund records the transaction reference staff sent the money with; `return_id` gets the
 * foreign key now that the Returns module owns `returns` (both BIGINT UNSIGNED).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            $table->string('reference', 100)->nullable()->after('method');
            $table->foreign('return_id')->references('id')->on('returns')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            $table->dropForeign(['return_id']);
            $table->dropColumn('reference');
        });
    }
};
