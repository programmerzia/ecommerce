<?php

namespace App\Modules\Media\Http\Controllers;

use App\Modules\Media\Actions\StoreUpload;
use App\Modules\Media\Http\Requests\StoreUploadRequest;
use App\Modules\Media\Http\Resources\UploadResource;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;

/** Serves both POST /uploads (customer) and POST /admin/uploads (staff). */
class UploadController
{
    public function store(StoreUploadRequest $request, StoreUpload $action): JsonResponse
    {
        $upload = $action->handle($request->file('file'), $request->validated('purpose'), $request->user());

        return ApiResponse::created(UploadResource::make($upload), __('File uploaded'));
    }
}
