<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Models\Banner;
use App\Modules\Cms\Queries\HomeFeed;
use App\Platform\Audit\Audit;
use App\Platform\Media\Media;
use Illuminate\Support\Facades\DB;

class UpdateBanner
{
    /** @param  array<string, mixed>  $data  validated by UpdateBannerRequest */
    public function handle(Banner $banner, array $data): Banner
    {
        $replaced = [];

        $banner = DB::transaction(function () use ($banner, $data, &$replaced) {
            $banner = Banner::query()->lockForUpdate()->findOrFail($banner->id);
            $before = $banner->only($banner->getFillable());
            $old = array_filter([$banner->image_desktop_path, $banner->image_mobile_path]);

            $banner->update($data);
            $new = array_filter([$banner->image_desktop_path, $banner->image_mobile_path]);
            Media::attach(array_values($new));
            $replaced = array_values(array_diff($old, $new));

            Audit::record('banner.updated', $banner, $before, $banner->only($banner->getFillable()));

            return $banner;
        });

        foreach ($replaced as $path) {
            Media::delete($path);   // an image the banner no longer uses
        }
        HomeFeed::forget();

        return $banner;
    }
}
