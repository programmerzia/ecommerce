<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Products, their variants, categories and images. DATABASE.md §5.
 *
 * Invariants the database enforces (the Actions enforce them first, with field-level errors):
 *  - SKU unique across every variant ever created (trashed included), so a SKU in order history is never reused.
 *  - 0 <= selling_price <= regular_price, purchase_cost >= 0 (CHECK constraints).
 *  - At most one live default variant per product, and live attribute combinations unique per product
 *    (unique indexes over generated columns that are NULL once the row is soft-deleted).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_id')->constrained('vendors')->restrictOnDelete();     // house vendor today (ADR-016)
            $table->foreignId('brand_id')->nullable()->constrained('brands')->restrictOnDelete();
            $table->foreignId('category_id')->constrained('categories')->restrictOnDelete(); // primary category
            $table->string('slug')->unique();
            $table->string('name_en');
            $table->string('name_bn');
            $table->string('short_description_en', 500)->nullable();
            $table->string('short_description_bn', 500)->nullable();
            $table->text('description_en')->nullable();
            $table->text('description_bn')->nullable();
            $table->string('status', 30)->default('draft');                 // draft, active, archived (ProductStatus)
            $table->boolean('is_featured')->default(false);
            $table->boolean('cod_allowed')->default(true);
            $table->unsignedInteger('weight_grams')->nullable();
            // Selling-price range of the live, active variants. Written only by ProductWriter; serves
            // the price filter and the price sort of the product list without a join.
            $table->decimal('min_price', 12, 2)->nullable();
            $table->decimal('max_price', 12, 2)->nullable();
            $table->decimal('rating_avg', 3, 2)->default(0);                  // written by Engagement later
            $table->unsignedInteger('rating_count')->default(0);
            $table->unsignedInteger('sold_count')->default(0);
            $table->string('meta_title')->nullable();
            $table->string('meta_description', 500)->nullable();
            $table->timestamp('published_at')->nullable();                     // first time it became active
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'published_at']);   // newest
            $table->index(['status', 'min_price']);      // price range and price sort
            $table->index(['status', 'is_featured']);
            $table->index(['brand_id', 'status']);
        });

        // Every category the product is listed in, the primary one included, so "category and its
        // descendants" is one join: product_categories -> categories.path LIKE '1/14/%'.
        Schema::create('product_categories', function (Blueprint $table) {
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('categories')->restrictOnDelete();
            $table->primary(['product_id', 'category_id']);
            $table->index(['category_id', 'product_id']);
        });

        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->string('sku', 64)->unique();
            $table->decimal('regular_price', 12, 2);
            $table->decimal('selling_price', 12, 2);
            $table->decimal('purchase_cost', 12, 2)->nullable();             // null = not recorded
            $table->unsignedInteger('weight_grams')->nullable();             // overrides the product's
            $table->boolean('is_default')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            // Sorted attribute_value ids, e.g. "3-17"; "" for a product without options. Written by ProductWriter.
            $table->string('combination_key')->default('');
            $table->timestamps();
            $table->softDeletes();

            $table->string('live_combination_key')->nullable()
                ->storedAs('IF(deleted_at IS NULL, combination_key, NULL)');
            $table->unsignedTinyInteger('live_default')->nullable()
                ->storedAs('IF(is_default = 1 AND deleted_at IS NULL, 1, NULL)');

            $table->unique(['product_id', 'live_combination_key'], 'product_variants_live_combination_unique');
            $table->unique(['product_id', 'live_default'], 'product_variants_live_default_unique');
        });

        DB::statement('ALTER TABLE product_variants
            ADD CONSTRAINT product_variants_price_check CHECK (selling_price >= 0 AND selling_price <= regular_price),
            ADD CONSTRAINT product_variants_cost_check CHECK (purchase_cost IS NULL OR purchase_cost >= 0)');

        Schema::create('variant_attribute_values', function (Blueprint $table) {
            $table->foreignId('variant_id')->constrained('product_variants')->cascadeOnDelete();
            $table->foreignId('attribute_value_id')->constrained('attribute_values')->restrictOnDelete();
            $table->primary(['variant_id', 'attribute_value_id']);
            $table->index('attribute_value_id');
        });

        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->string('path')->unique();               // an uploads.path; one image row per file
            $table->string('alt_en')->nullable();
            $table->string('alt_bn')->nullable();
            $table->unsignedInteger('sort_order')->default(0); // the lowest is the primary image
            $table->timestamps();

            $table->index(['product_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_images');
        Schema::dropIfExists('variant_attribute_values');
        Schema::dropIfExists('product_variants');
        Schema::dropIfExists('product_categories');
        Schema::dropIfExists('products');
    }
};
