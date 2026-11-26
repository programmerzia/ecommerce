<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('brands', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name_en');
            $table->string('name_bn');
            $table->boolean('is_active')->default(true);

            // Add your columns here. Check docs/DATABASE.md for the agreed design.
            //   Money:        $table->decimal('price', 12, 2);          never float or double
            //   Foreign key:  $table->foreignId('brand_id')->constrained()->restrictOnDelete();

            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('brands');
    }
};
