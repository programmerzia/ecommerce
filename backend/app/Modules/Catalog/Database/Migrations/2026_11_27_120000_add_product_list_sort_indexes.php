<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sort indexes for GET /products (CAT-05). Every sort is `status = active` then a column, so each
 * index starts with status; the trailing primary key makes `id desc` the free tie-breaker.
 *  - popular:      is_featured desc, sold_count desc
 *  - best_selling: sold_count desc
 *  - rating:       rating_avg desc, rating_count desc
 * newest, price_asc and price_desc already have (status, published_at) and (status, min_price).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->index(['status', 'is_featured', 'sold_count'], 'products_popular_index');
            $table->index(['status', 'sold_count'], 'products_best_selling_index');
            $table->index(['status', 'rating_avg', 'rating_count'], 'products_rating_index');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex('products_popular_index');
            $table->dropIndex('products_best_selling_index');
            $table->dropIndex('products_rating_index');
        });
    }
};
