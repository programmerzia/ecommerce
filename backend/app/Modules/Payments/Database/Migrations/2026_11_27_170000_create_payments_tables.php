<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Payments, attempts, the callback inbox, refunds and refund calls. DATABASE.md §10, ADR-012, ADR-015.
 * Financial rows are never deleted (restrict). The inbox is append-only. Only COD is used today
 * (no attempts, no callbacks, no refunds yet): the other tables are the agreed shape for PAY-03 onward.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('order_id')->constrained('orders')->restrictOnDelete();
            $table->string('method', 20);     // cod, bkash, nagad, card
            $table->string('provider', 30);   // cod, sslcommerz, bkash, ...
            $table->decimal('amount', 12, 2);
            $table->string('status', 30);
            $table->timestamp('paid_at')->nullable();
            $table->decimal('refunded_amount', 12, 2)->default(0);
            $table->timestamps();

            $table->index('order_id');
            $table->index(['status', 'created_at']);
            $table->index(['method', 'created_at']);
        });
        DB::statement('ALTER TABLE payments ADD CONSTRAINT payments_amounts_check CHECK (amount >= 0 AND refunded_amount >= 0 AND refunded_amount <= amount)');

        Schema::create('payment_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->constrained('payments')->restrictOnDelete();
            $table->string('provider', 30);
            $table->string('provider_reference', 64)->unique();          // our id sent to the gateway
            $table->string('provider_transaction_id', 128)->nullable();
            $table->decimal('amount', 12, 2);
            $table->string('status', 30);
            $table->text('redirect_url')->nullable();
            $table->json('request_payload')->nullable();                 // secrets stripped
            $table->json('response_payload')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();

            $table->unique(['provider', 'provider_transaction_id']);
            $table->index(['status', 'created_at']);                    // reconciliation sweep
            $table->index('payment_id');
        });

        // Inbox, append-only apart from processed_at/result.
        Schema::create('payment_callback_events', function (Blueprint $table) {
            $table->id();
            $table->string('provider', 30);
            $table->string('event_key', 191);
            $table->json('payload');
            $table->boolean('signature_valid')->default(false);
            $table->timestamp('received_at')->useCurrent();
            $table->timestamp('processed_at')->nullable();
            $table->string('result', 50)->nullable();

            $table->unique(['provider', 'event_key']);
            $table->index('processed_at');
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('payment_id')->constrained('payments')->restrictOnDelete();
            $table->unsignedBigInteger('return_id')->nullable();         // FK added when the Returns module exists
            $table->decimal('amount', 12, 2);
            $table->string('method', 20);                                // original, bkash_manual, bank, cash
            $table->string('status', 20);                                // requested, approved, processing, completed, failed
            $table->string('reason', 500)->nullable();
            $table->foreignId('requested_by')->nullable()->constrained('staff')->restrictOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('staff')->restrictOnDelete();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['payment_id', 'status']);
            $table->index('return_id');
        });
        DB::statement('ALTER TABLE refunds ADD CONSTRAINT refunds_amount_check CHECK (amount > 0)');

        Schema::create('refund_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('refund_id')->constrained('refunds')->restrictOnDelete();
            $table->string('provider', 30);
            $table->string('provider_refund_id', 128)->nullable()->unique();
            $table->decimal('amount', 12, 2);
            $table->string('status', 20);
            $table->json('request_payload')->nullable();
            $table->json('response_payload')->nullable();
            $table->timestamps();

            $table->index('refund_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refund_transactions');
        Schema::dropIfExists('refunds');
        Schema::dropIfExists('payment_callback_events');
        Schema::dropIfExists('payment_attempts');
        Schema::dropIfExists('payments');
    }
};
