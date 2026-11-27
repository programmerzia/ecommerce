<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The risk decision recorded for a COD order when it is placed (ORD-07, reduced scope: blocklist and value limit).
 * One row per checked order. `decision` `review` asks staff to look at the order before confirming; they clear it
 * (`reviewed_at`, `reviewed_by`, `review_note`) and the order stops counting as needing review.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_risk_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained('orders')->restrictOnDelete();
            $table->string('decision', 10);                       // clear | review
            $table->json('reasons');                              // list of RiskReason codes, empty when clear
            $table->decimal('order_total', 12, 2);                // the order's grand total when it was checked
            $table->decimal('review_threshold', 12, 2)->nullable(); // the setting's value then (null when not used)
            $table->foreignId('reviewed_by')->nullable()->constrained('staff')->restrictOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('review_note', 500)->nullable();
            $table->timestamps();

            $table->index(['decision', 'reviewed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_risk_checks');
    }
};
