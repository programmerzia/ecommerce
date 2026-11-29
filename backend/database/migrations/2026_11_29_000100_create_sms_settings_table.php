<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** NTF-02. DATABASE.md §13. One row (id 1) of admin-edited SMS configuration; the token is stored encrypted. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sms_settings', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->string('driver', 20)->default('log');
            $table->string('base_url', 255)->default('');
            $table->string('sender_id', 30)->default('');
            $table->string('sid', 60)->default('');
            $table->text('api_token')->nullable();              // Crypt::encryptString; never returned by any endpoint
            $table->boolean('sending_enabled')->default(true);   // master switch
            $table->unsignedInteger('daily_limit')->default(0);  // 0 = unlimited; OTP is exempt
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sms_settings');
    }
};
