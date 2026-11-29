<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Saved delivery addresses (FND-04). Geo ids point at the locations; names are read from Geo, never copied. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_addresses', function (Blueprint $table) {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->string('label', 20)->default('home');            // home | office | other
            $table->string('recipient_name', 150);
            $table->char('phone', 13);
            $table->unsignedSmallInteger('division_id');
            $table->unsignedSmallInteger('district_id');
            $table->unsignedInteger('upazila_id');
            $table->string('address_line', 500);
            $table->string('landmark', 255)->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->foreign('division_id')->references('id')->on('divisions')->restrictOnDelete();
            $table->foreign('district_id')->references('id')->on('districts')->restrictOnDelete();
            $table->foreign('upazila_id')->references('id')->on('upazilas')->restrictOnDelete();
            $table->index(['customer_id', 'is_default']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_addresses');
    }
};
