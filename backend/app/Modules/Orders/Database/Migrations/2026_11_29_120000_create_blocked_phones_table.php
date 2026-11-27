<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Phone numbers refused cash on delivery (ORD-07, reduced scope). One row per canonical phone (8801XXXXXXXXX). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('blocked_phones', function (Blueprint $table) {
            $table->id();
            $table->char('phone', 13)->unique();
            $table->string('reason', 500)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('staff')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blocked_phones');
    }
};
