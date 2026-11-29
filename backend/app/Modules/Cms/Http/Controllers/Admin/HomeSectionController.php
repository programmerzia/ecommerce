<?php

namespace App\Modules\Cms\Http\Controllers\Admin;

use App\Modules\Cms\Actions\CreateHomeSection;
use App\Modules\Cms\Actions\DeleteHomeSection;
use App\Modules\Cms\Actions\UpdateHomeSection;
use App\Modules\Cms\Http\Requests\ListCmsRequest;
use App\Modules\Cms\Http\Requests\StoreHomeSectionRequest;
use App\Modules\Cms\Http\Requests\UpdateHomeSectionRequest;
use App\Modules\Cms\Http\Resources\HomeSectionResource;
use App\Modules\Cms\Models\HomeSection;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Http\Sorting;
use Illuminate\Http\JsonResponse;

class HomeSectionController
{
    public function index(ListCmsRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $sections = HomeSection::query()
            ->when($filters['type'] ?? null, fn ($q, $v) => $q->where('type', $v))
            ->when($filters['state'] ?? null, fn ($q, $state) => match ($state) {
                'live' => $q->live(),
                'inactive' => $q->where('is_active', false),
                'scheduled' => $q->where('is_active', true)->where('starts_at', '>', now()),
                'expired' => $q->where('is_active', true)->where('ends_at', '<=', now()),
            })
            ->tap(fn ($q) => Sorting::apply($q, $filters['sort'] ?? null, ListCmsRequest::HOME_SECTION_SORTS, 'sort_order', 'id'))
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($sections, HomeSectionResource::class);
    }

    public function store(StoreHomeSectionRequest $request, CreateHomeSection $action): JsonResponse
    {
        return ApiResponse::created(HomeSectionResource::make($action->handle($request->validated())), __('Home section created'));
    }

    public function show(HomeSection $homeSection): JsonResponse
    {
        return ApiResponse::success(HomeSectionResource::make($homeSection));
    }

    public function update(UpdateHomeSectionRequest $request, HomeSection $homeSection, UpdateHomeSection $action): JsonResponse
    {
        return ApiResponse::success(HomeSectionResource::make($action->handle($homeSection, $request->validated())), __('Home section updated'));
    }

    public function destroy(HomeSection $homeSection, DeleteHomeSection $action): JsonResponse
    {
        $action->handle($homeSection);

        return ApiResponse::success(null, __('Home section deleted'));
    }
}
