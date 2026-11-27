<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Page;
use App\Platform\Audit\Audit;
use App\Platform\Support\HtmlSanitizer;
use Illuminate\Support\Facades\DB;

class UpdatePage
{
    /** @param  array<string, mixed>  $data  validated by UpdatePageRequest */
    public function handle(Page $page, array $data): Page
    {
        foreach (['body_en', 'body_bn'] as $field) {
            if (isset($data[$field])) {
                $data[$field] = HtmlSanitizer::clean($data[$field]);
            }
        }

        return DB::transaction(function () use ($page, $data) {
            $page = Page::query()->lockForUpdate()->findOrFail($page->id);
            $before = $page->only(['title_en', 'title_bn', 'meta_title', 'meta_description', 'is_published']);

            $page->update($data);
            // The bodies are long: the audit row records that they changed, not the text.
            Audit::record('page.updated', $page, $before + ['body_changed' => false], $page->only(array_keys($before)) + ['body_changed' => $page->wasChanged(['body_en', 'body_bn'])]);

            return $page;
        });
    }
}
