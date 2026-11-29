<?php

namespace App\Modules\Cms\Http\Controllers\Admin;

use App\Modules\Cms\Actions\CreatePage;
use App\Modules\Cms\Actions\DeletePage;
use App\Modules\Cms\Actions\UpdatePage;
use App\Modules\Cms\Http\Requests\ListCmsRequest;
use App\Modules\Cms\Http\Requests\StorePageRequest;
use App\Modules\Cms\Http\Requests\UpdatePageRequest;
use App\Modules\Cms\Http\Resources\PageResource;
use App\Modules\Cms\Models\Page;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Http\Sorting;
use Illuminate\Http\JsonResponse;

class PageController
{
    public function index(ListCmsRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $pages = Page::query()
            ->when($filters['q'] ?? null, fn ($q, $v) => $q->where(fn ($w) => $w
                ->where('slug', 'like', '%'.addcslashes($v, '%_\\').'%')
                ->orWhere('title_en', 'like', '%'.addcslashes($v, '%_\\').'%')
                ->orWhere('title_bn', 'like', '%'.addcslashes($v, '%_\\').'%')))
            ->when(array_key_exists('is_published', $filters), fn ($q) => $q->where('is_published', $filters['is_published']))
            ->tap(fn ($q) => isset($filters['sort']) ? Sorting::apply($q, $filters['sort'], ListCmsRequest::PAGE_SORTS, 'id', 'id') : $q->orderBy('id'))
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($pages, PageResource::class);
    }

    public function store(StorePageRequest $request, CreatePage $action): JsonResponse
    {
        return ApiResponse::created(PageResource::make($action->handle($request->validated())), __('Page created'));
    }

    public function show(Page $page): JsonResponse
    {
        return ApiResponse::success(PageResource::make($page));
    }

    public function update(UpdatePageRequest $request, Page $page, UpdatePage $action): JsonResponse
    {
        return ApiResponse::success(PageResource::make($action->handle($page, $request->validated())), __('Page updated'));
    }

    public function destroy(Page $page, DeletePage $action): JsonResponse
    {
        $action->handle($page);

        return ApiResponse::success(null, __('Page deleted'));
    }
}
