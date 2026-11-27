<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Enums\HomeSectionType;
use App\Modules\Cms\Models\HomeSection;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class CreateHomeSection
{
    /** @param  array<string, mixed>  $data  validated by StoreHomeSectionRequest */
    public function handle(array $data): HomeSection
    {
        $data['config'] = HomeSectionConfig::normalise(HomeSectionType::from($data['type']), $data['config'] ?? null);

        $section = DB::transaction(function () use ($data) {
            $section = HomeSection::create($data);
            Audit::record('home_section.created', $section, null, $section->only($section->getFillable()));

            return $section->refresh();
        });

        HomeFeed::forget();

        return $section;
    }
}
