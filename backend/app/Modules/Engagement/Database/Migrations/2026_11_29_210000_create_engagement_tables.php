<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Product reviews (ENG-01, ENG-02) and support tickets (ENG-03). DATABASE.md §13. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_reviews', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            // Set = a verified purchase; unique = one review per order line.
            $table->foreignId('order_item_id')->nullable()->unique()->constrained('order_items')->nullOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->string('title', 150)->nullable();
            $table->text('body');
            $table->string('status', 20)->default('pending');   // pending | approved | rejected | hidden
            $table->foreignId('moderated_by')->nullable()->constrained('staff')->nullOnDelete();
            $table->timestamp('moderated_at')->nullable();
            $table->text('reply_en')->nullable();
            $table->text('reply_bn')->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->foreignId('replied_by')->nullable()->constrained('staff')->nullOnDelete();
            $table->timestamps();

            $table->index(['product_id', 'status', 'created_at']);
            $table->index(['status', 'created_at']);
            $table->index('customer_id');
        });

        Schema::create('review_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_id')->constrained('product_reviews')->cascadeOnDelete();
            $table->string('path');
            $table->timestamps();
        });

        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->string('ticket_number', 20)->unique();
            $table->foreignId('customer_id')->nullable()->constrained('customers')->nullOnDelete();
            $table->string('name', 150);
            $table->char('phone', 13);
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->string('subject', 200);
            $table->string('category', 20);
            $table->string('status', 20)->default('open');       // open | pending_customer | resolved | closed
            $table->string('priority', 10)->default('normal');   // low | normal | high | urgent
            $table->foreignId('assigned_to')->nullable()->constrained('staff')->nullOnDelete();
            $table->timestamp('last_message_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'last_message_at']);
            $table->index(['customer_id', 'last_message_at']);
            $table->index('phone');
        });

        Schema::create('support_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained('support_tickets')->cascadeOnDelete();
            $table->string('author_type', 10);                   // customer (a guest too: author_id null) | staff
            $table->unsignedBigInteger('author_id')->nullable();
            $table->text('body');
            $table->boolean('is_internal')->default(false);      // staff note, never shown to the customer
            $table->json('attachments')->nullable();             // list of upload paths
            $table->timestamps();

            $table->index(['ticket_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('support_messages');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('review_images');
        Schema::dropIfExists('product_reviews');
    }
};
