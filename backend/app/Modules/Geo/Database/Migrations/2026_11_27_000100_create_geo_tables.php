<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('delivery_zones', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();           // inside_dhaka | dhaka_suburbs | outside_dhaka
            $table->string('name_en');
            $table->string('name_bn');
            $table->decimal('base_fee', 12, 2);
            $table->unsignedTinyInteger('eta_min_days');
            $table->unsignedTinyInteger('eta_max_days');
            $table->boolean('cod_available')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('divisions', function (Blueprint $table) {
            $table->unsignedSmallInteger('id')->primary();   // ids come from the national geocode dataset
            $table->string('name_en');
            $table->string('name_bn');
        });

        Schema::create('districts', function (Blueprint $table) {
            $table->unsignedSmallInteger('id')->primary();
            $table->unsignedSmallInteger('division_id');
            $table->string('name_en');
            $table->string('name_bn');
            // Every upazila in the district uses this zone unless it overrides it.
            $table->foreignId('delivery_zone_id')->constrained()->restrictOnDelete();

            $table->foreign('division_id')->references('id')->on('divisions')->restrictOnDelete();
        });

        Schema::create('upazilas', function (Blueprint $table) {
            $table->unsignedInteger('id')->primary();
            $table->unsignedSmallInteger('district_id');
            $table->string('name_en');
            $table->string('name_bn');
            $table->string('type', 10)->default('upazila');  // upazila | thana (metropolitan)
            $table->foreignId('delivery_zone_id')->nullable()->constrained()->restrictOnDelete();
            $table->boolean('is_active')->default(true);

            $table->foreign('district_id')->references('id')->on('districts')->restrictOnDelete();
            $table->index(['district_id', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('upazilas');
        Schema::dropIfExists('districts');
        Schema::dropIfExists('divisions');
        Schema::dropIfExists('delivery_zones');
    }
};
