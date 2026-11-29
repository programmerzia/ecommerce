<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** NTF-02 (driver on the delivery log) and NTF-04 (customer inbox). DATABASE.md §13. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_logs', function (Blueprint $table) {
            $table->string('driver', 20)->nullable()->after('status'); // the SMS driver that handled the last attempt
        });

        Schema::create('customer_notifications', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->unsignedBigInteger('customer_id');
            $table->string('type', 60);                      // the notification event, e.g. order.placed
            $table->string('title_en', 150);
            $table->string('title_bn', 150);
            $table->text('body_en');
            $table->text('body_bn');
            $table->ulid('order_public_id')->nullable();
            $table->string('dedupe_key', 150)->unique();     // event:scope:customer; a replayed event cannot insert twice
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['customer_id', 'read_at', 'id']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_notifications');
        Schema::table('notification_logs', function (Blueprint $table) {
            $table->dropColumn('driver');
        });
    }
};
