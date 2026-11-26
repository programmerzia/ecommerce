<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * CAT-07: the one searchable document of a product. Laravel Scout's database engine searches columns of
 * the model's own table only, so the words from other tables (brand, categories, SKUs) are denormalised
 * into `search_text` by ProductSearchText. Default parser FULLTEXT: see ProductSearch for why not ngram.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->text('search_text')->nullable()->after('meta_description');
            $table->fullText('search_text', 'products_search_text_fulltext');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropFullText('products_search_text_fulltext');
            $table->dropColumn('search_text');
        });
    }
};
