<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Banner;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class DeleteBanner
{
    public function handle(Banner $banner): void
    {
        $paths = array_filter([$banner->image_desktop_path, $banner->image_mobile_path]);

        DB::transaction(function () use ($banner) {
            $before = $banner->only($banner->getFillable());
            $banner->delete();

            Audit::record('banner.deleted', $banner, $before, null);
        });

        foreach ($paths as $path) {
            Media::delete($path);
        }
        HomeFeed::forget();
    }
}
