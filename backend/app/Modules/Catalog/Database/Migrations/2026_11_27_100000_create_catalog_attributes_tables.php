<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Variant axes (Color, Size, Storage) and their values (Red, XL, 256GB). DATABASE.md §5. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attributes', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();                  // color, size, storage
            $table->string('name_en');
            $table->string('name_bn');
            $table->string('display_type', 30)->default('text');    // text, swatch
            $table->timestamps();
        });

        Schema::create('attribute_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attribute_id')->constrained('attributes')->cascadeOnDelete();
            $table->string('value_en');
            $table->string('value_bn');
            $table->char('swatch_hex', 7)->nullable();               // #RRGGBB, for display_type swatch
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->unique(['attribute_id', 'value_en']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attribute_values');
        Schema::dropIfExists('attributes');
    }
};
