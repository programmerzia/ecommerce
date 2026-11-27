<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\HomeSection;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class DeleteHomeSection
{
    public function handle(HomeSection $section): void
    {
        DB::transaction(function () use ($section) {
            $before = $section->only($section->getFillable());
            $section->delete();

            Audit::record('home_section.deleted', $section, $before, null);
        });

        HomeFeed::forget();
    }
}
