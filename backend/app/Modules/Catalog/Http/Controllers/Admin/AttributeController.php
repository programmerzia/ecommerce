<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\CreateAttribute;
use App\Modules\Catalog\Actions\DeleteAttribute;
use App\Modules\Catalog\Actions\UpdateAttribute;
use App\Modules\Catalog\Http\Requests\StoreAttributeRequest;
use App\Modules\Catalog\Http\Requests\UpdateAttributeRequest;
use App\Modules\Catalog\Http\Resources\AttributeResource;
use App\Modules\Catalog\Models\Attribute;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttributeController
{
    public function index(Request $request): JsonResponse
    {
        $attributes = Attribute::query()->with('values')->orderBy('id')->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($attributes, AttributeResource::class);
    }

    public function store(StoreAttributeRequest $request, CreateAttribute $action): JsonResponse
    {
        return ApiResponse::created(AttributeResource::make($action->handle($request->validated())), __('Attribute created'));
    }

    public function show(Attribute $attribute): JsonResponse
    {
        return ApiResponse::success(AttributeResource::make($attribute->load('values')));
    }

    public function update(UpdateAttributeRequest $request, Attribute $attribute, UpdateAttribute $action): JsonResponse
    {
        return ApiResponse::success(AttributeResource::make($action->handle($attribute, $request->validated())), __('Attribute updated'));
    }

    public function destroy(Attribute $attribute, DeleteAttribute $action): JsonResponse
    {
        $action->handle($attribute);

        return ApiResponse::success(null, __('Attribute deleted'));
    }
}
