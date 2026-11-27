<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Banner;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class CreateBanner
{
    /** @param  array<string, mixed>  $data  validated by StoreBannerRequest */
    public function handle(array $data): Banner
    {
        $banner = DB::transaction(function () use ($data) {
            $banner = Banner::create($data);
            Media::attach(array_values(array_filter([$banner->image_desktop_path, $banner->image_mobile_path])));

            Audit::record('banner.created', $banner, null, $banner->only($banner->getFillable()));

            return $banner->refresh();
        });

        HomeFeed::forget();

        return $banner;
    }
}
