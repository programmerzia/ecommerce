<?php

namespace App\Modules\Cms\Database\Seeders;

use App\Modules\Cms\Models\Page;
use Illuminate\Database\Seeder;

/**
 * The seven pages the storefront footer links to, as placeholders to be replaced in the admin. Idempotent: a page
 * that exists (edited or not) is never overwritten. The text is deliberately generic and says it is a placeholder.
 */
class CmsPagesSeeder extends Seeder
{
    /** @var array<string, array{0: string, 1: string}> slug => [title_en, title_bn] */
    private const PAGES = [
        'about' => ['About us', 'আমাদের সম্পর্কে'],
        'contact' => ['Contact us', 'যোগাযোগ'],
        'privacy' => ['Privacy policy', 'গোপনীয়তা নীতি'],
        'terms' => ['Terms and conditions', 'শর্তাবলী'],
        'return-policy' => ['Return policy', 'রিটার্ন নীতি'],
        'delivery-policy' => ['Delivery policy', 'ডেলিভারি নীতি'],
        'faq' => ['Frequently asked questions', 'সাধারণ জিজ্ঞাসা'],
    ];

    public function run(): void
    {
        foreach (self::PAGES as $slug => [$titleEn, $titleBn]) {
            Page::firstOrCreate(['slug' => $slug], [
                'title_en' => $titleEn,
                'title_bn' => $titleBn,
                'body_en' => "<p>The {$titleEn} page is a placeholder. The store owner will replace this text.</p>",
                'body_bn' => "<p>{$titleBn} পাতাটি অস্থায়ী। দোকানের মালিক শীঘ্রই এই লেখা পরিবর্তন করবেন।</p>",
                'is_published' => true,
            ]);
        }
    }
}
