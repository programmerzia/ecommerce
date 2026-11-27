<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Page;
use App\Platform\Audit\Audit;
use App\Platform\Support\HtmlSanitizer;
use Illuminate\Support\Facades\DB;

class CreatePage
{
    /** @param  array<string, mixed>  $data  validated by StorePageRequest */
    public function handle(array $data): Page
    {
        $data['body_en'] = HtmlSanitizer::clean($data['body_en']);
        $data['body_bn'] = HtmlSanitizer::clean($data['body_bn']);

        return DB::transaction(function () use ($data) {
            $page = Page::create($data);
            Audit::record('page.created', $page, null, $page->only(['slug', 'title_en', 'title_bn', 'is_published']));

            return $page->refresh();
        });
    }
}
