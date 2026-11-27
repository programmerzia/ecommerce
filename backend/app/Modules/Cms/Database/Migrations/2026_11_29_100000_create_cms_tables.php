<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Banners, home sections and static pages. DATABASE.md §13, tasks CMS-01 and CMS-02. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('banners', function (Blueprint $table) {
            $table->id();
            $table->string('placement', 30);                       // BannerPlacement: hero, promo, strip
            $table->string('title_en', 200);
            $table->string('title_bn', 200);
            $table->string('subtitle_en', 300)->nullable();
            $table->string('subtitle_bn', 300)->nullable();
            $table->string('cta_label_en', 80)->nullable();
            $table->string('cta_label_bn', 80)->nullable();
            $table->string('image_desktop_path');
            $table->string('image_mobile_path')->nullable();
            $table->string('link_url', 500)->nullable();           // a site path ("/products") or an https URL
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['placement', 'is_active', 'sort_order']);
        });

        Schema::create('home_sections', function (Blueprint $table) {
            $table->id();
            $table->string('type', 30);                            // HomeSectionType
            $table->string('title_en', 200);
            $table->string('title_bn', 200);
            $table->json('config')->nullable();                    // per type, validated on write
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::create('cms_pages', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 100)->unique();
            $table->string('title_en', 200);
            $table->string('title_bn', 200);
            $table->mediumText('body_en');                         // sanitised HTML, see HtmlSanitizer
            $table->mediumText('body_bn');
            $table->string('meta_title', 255)->nullable();
            $table->string('meta_description', 500)->nullable();
            $table->boolean('is_published')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cms_pages');
        Schema::dropIfExists('home_sections');
        Schema::dropIfExists('banners');
    }
};
