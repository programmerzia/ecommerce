<?php

namespace App\Modules\Catalog\Http\Controllers\Admin;

use App\Modules\Catalog\Actions\CreateAttributeValue;
use App\Modules\Catalog\Actions\DeleteAttributeValue;
use App\Modules\Catalog\Actions\UpdateAttributeValue;
use App\Modules\Catalog\Http\Requests\StoreAttributeValueRequest;
use App\Modules\Catalog\Http\Requests\UpdateAttributeValueRequest;
use App\Modules\Catalog\Http\Resources\AttributeValueResource;
use App\Modules\Catalog\Models\Attribute;
use App\Modules\Catalog\Models\AttributeValue;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

class AttributeValueController
{
    public function store(StoreAttributeValueRequest $request, Attribute $attribute, CreateAttributeValue $action): JsonResponse
    {
        return ApiResponse::created(AttributeValueResource::make($action->handle($attribute, $request->validated())), __('Value created'));
    }

    public function update(UpdateAttributeValueRequest $request, Attribute $attribute, AttributeValue $value, UpdateAttributeValue $action): JsonResponse
    {
        return ApiResponse::success(AttributeValueResource::make($action->handle($value, $request->validated())), __('Value updated'));
    }

    public function destroy(Attribute $attribute, AttributeValue $value, DeleteAttributeValue $action): JsonResponse
    {
        $action->handle($value);

        return ApiResponse::success(null, __('Value deleted'));
    }
}
