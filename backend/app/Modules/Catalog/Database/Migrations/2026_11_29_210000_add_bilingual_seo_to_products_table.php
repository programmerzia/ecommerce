<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Product SEO text in both languages (CAT-10 follow-up): `meta_title` and `meta_description` become the English
 * columns, each gets a Bangla twin. The values already stored stay as the English text.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->renameColumn('meta_title', 'meta_title_en');
            $table->renameColumn('meta_description', 'meta_description_en');
        });
        Schema::table('products', function (Blueprint $table) {
            $table->string('meta_title_bn')->nullable()->after('meta_title_en');
            $table->string('meta_description_bn', 500)->nullable()->after('meta_description_en');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['meta_title_bn', 'meta_description_bn']);
        });
        Schema::table('products', function (Blueprint $table) {
            $table->renameColumn('meta_title_en', 'meta_title');
            $table->renameColumn('meta_description_en', 'meta_description');
        });
    }
};
