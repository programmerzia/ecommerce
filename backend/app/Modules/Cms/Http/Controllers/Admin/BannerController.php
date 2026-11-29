<?php

namespace App\Modules\Cms\Http\Controllers\Admin;

use App\Modules\Cms\Actions\CreateBanner;
use App\Modules\Cms\Actions\DeleteBanner;
use App\Modules\Cms\Actions\UpdateBanner;
use App\Modules\Cms\Http\Requests\ListCmsRequest;
use App\Modules\Cms\Http\Requests\StoreBannerRequest;
use App\Modules\Cms\Http\Requests\UpdateBannerRequest;
use App\Modules\Cms\Http\Resources\BannerResource;
use App\Modules\Cms\Models\Banner;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Http\Sorting;
use Illuminate\Http\JsonResponse;

class BannerController
{
    public function index(ListCmsRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $banners = Banner::query()
            ->when($filters['placement'] ?? null, fn ($q, $v) => $q->where('placement', $v))
            ->when($filters['q'] ?? null, fn ($q, $v) => $q->where(fn ($w) => $w
                ->where('title_en', 'like', '%'.addcslashes($v, '%_\\').'%')
                ->orWhere('title_bn', 'like', '%'.addcslashes($v, '%_\\').'%')))
            ->when($filters['state'] ?? null, fn ($q, $state) => match ($state) {
                'live' => $q->live(),
                'inactive' => $q->where('is_active', false),
                'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                'expired' => $q->where('is_active', true)->where('ends_at', '<=', now()),
            })
            ->tap(fn ($q) => isset($filters['sort'])
                ? Sorting::apply($q, $filters['sort'], ListCmsRequest::BANNER_SORTS, 'sort_order', 'id')
                : $q->orderBy('placement')->orderBy('sort_order')->orderBy('id'))
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($banners, BannerResource::class);
    }

    public function store(StoreBannerRequest $request, CreateBanner $action): JsonResponse
    {
        return ApiResponse::created(BannerResource::make($action->handle($request->validated())), __('Banner created'));
    }

    public function show(Banner $banner): JsonResponse
    {
        return ApiResponse::success(BannerResource::make($banner));
    }

    public function update(UpdateBannerRequest $request, Banner $banner, UpdateBanner $action): JsonResponse
    {
        return ApiResponse::success(BannerResource::make($action->handle($banner, $request->validated())), __('Banner updated'));
    }

    public function destroy(Banner $banner, DeleteBanner $action): JsonResponse
    {
        $action->handle($banner);

        return ApiResponse::success(null, __('Banner deleted'));
    }
}
