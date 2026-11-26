<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\CreateCategory;
use App\Modules\Catalog\Actions\DeleteCategory;
use App\Modules\Catalog\Actions\ReorderCategories;
use App\Modules\Catalog\Actions\UpdateCategory;
use App\Modules\Catalog\Http\Requests\ReorderCategoriesRequest;
use App\Modules\Catalog\Http\Requests\StoreCategoryRequest;
use App\Modules\Catalog\Http\Requests\UpdateCategoryRequest;
use App\Modules\Catalog\Http\Resources\CategoryResource;
use App\Modules\Catalog\Models\Category;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CategoryController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['sometimes', 'string', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
            'parent_id' => ['sometimes', 'integer'],
        ]);

        $categories = Category::query()
            ->when($filters['q'] ?? null, fn ($query, $q) => $query->where(fn ($w) => $w
                ->where('name_en', 'like', "%{$q}%")
                ->orWhere('name_bn', 'like', "%{$q}%")
                ->orWhere('slug', 'like', "%{$q}%")))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query->where('is_active', $filters['is_active']))
            ->when(array_key_exists('parent_id', $filters), fn ($query) => $query->where('parent_id', $filters['parent_id']))
            ->orderBy('depth')->orderBy('sort_order')->orderBy('id')
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($categories, CategoryResource::class);
    }

    public function store(StoreCategoryRequest $request, CreateCategory $action): JsonResponse
    {
        $category = $action->handle($request->validated());

        return ApiResponse::created(CategoryResource::make($category), __('Category created'));
    }

    public function show(Category $category): JsonResponse
    {
        return ApiResponse::success(CategoryResource::make($category));
    }

    public function update(UpdateCategoryRequest $request, Category $category, UpdateCategory $action): JsonResponse
    {
        $category = $action->handle($category, $request->validated());

        return ApiResponse::success(CategoryResource::make($category), __('Category updated'));
    }

    public function reorder(ReorderCategoriesRequest $request, ReorderCategories $action): JsonResponse
    {
        $action->handle($request->validated()['items']);

        return ApiResponse::success(null, __('Categories reordered'));
    }

    public function destroy(Category $category, DeleteCategory $action): JsonResponse
    {
        $action->handle($category);

        return ApiResponse::success(null, __('Category deleted'));
    }
}
