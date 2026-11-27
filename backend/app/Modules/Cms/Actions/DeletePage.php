<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Page;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class DeletePage
{
    public function handle(Page $page): void
    {
        DB::transaction(function () use ($page) {
            $page->delete();
            Audit::record('page.deleted', $page, $page->only(['slug', 'title_en', 'title_bn', 'is_published']), null);
        });
    }
}
