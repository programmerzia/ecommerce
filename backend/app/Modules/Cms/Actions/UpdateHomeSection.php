<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Enums\HomeSectionType;
use App\Modules\Cms\Models\HomeSection;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

class UpdateHomeSection
{
    /** @param  array<string, mixed>  $data  validated by UpdateHomeSectionRequest */
    public function handle(HomeSection $section, array $data): HomeSection
    {
        $section = DB::transaction(function () use ($section, $data) {
            $section = HomeSection::query()->lockForUpdate()->findOrFail($section->id);
            $before = $section->only($section->getFillable());

            // The config is rebuilt whenever the type or the config changes, so a type switch drops the old keys.
            if (array_key_exists('type', $data) || array_key_exists('config', $data)) {
                $type = HomeSectionType::from($data['type'] ?? $section->type->value);
                $data['config'] = HomeSectionConfig::normalise($type, array_key_exists('config', $data) ? $data['config'] : $section->config);
            }

            $section->update($data);
            Audit::record('home_section.updated', $section, $before, $section->only($section->getFillable()));

            return $section;
        });

        HomeFeed::forget();

        return $section;
    }
}
