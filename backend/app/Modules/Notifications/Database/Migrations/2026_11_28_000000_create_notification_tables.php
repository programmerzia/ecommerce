<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** NTF-01. DATABASE.md §13. Templates are editable reference data; logs are the delivery record. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notification_templates', function (Blueprint $table) {
            $table->id();
            $table->string('event', 60);
            $table->string('channel', 10);                  // sms now; email | push | in_app later
            $table->text('body_en');
            $table->text('body_bn');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['event', 'channel']);
        });

        Schema::create('notification_logs', function (Blueprint $table) {
            $table->id();
            $table->string('channel', 10);
            $table->string('event', 60);
            $table->string('recipient', 150);               // phone as 8801XXXXXXXXX
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->char('locale', 2);
            $table->text('body');                            // the rendered message
            $table->string('status', 10);                    // queued | sent | failed
            $table->string('provider_message_id', 100)->nullable();
            $table->decimal('cost', 10, 4)->nullable();      // provider cost per message, taka; never used in order maths
            $table->text('error')->nullable();
            $table->string('dedupe_key', 150)->nullable();   // event:scope:channel; a replayed event cannot insert twice
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->unique('dedupe_key');
            $table->index(['status', 'created_at']);
            $table->index(['event', 'created_at']);
            $table->index('recipient');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_logs');
        Schema::dropIfExists('notification_templates');
    }
};
