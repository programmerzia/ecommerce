<?php

namespace App\Modules\Notifications\Http\Controllers\Api;

use App\Modules\Notifications\Http\Requests\ListInboxRequest;
use App\Modules\Notifications\Http\Resources\CustomerNotificationResource;
use App\Modules\Notifications\Models\CustomerNotification;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InboxController
{
    public function index(ListInboxRequest $request): JsonResponse
    {
        $mine = CustomerNotification::query()->where('customer_id', $request->user()->id);

        $page = (clone $mine)
            ->when($request->boolean('unread'), fn ($q) => $q->whereNull('read_at'))
            ->orderByDesc('id')
            ->paginate(Pagination::perPage($request));

        $response = ApiResponse::paginated($page, CustomerNotificationResource::class);
        $body = $response->getData(true);
        $body['meta']['unread_count'] = (clone $mine)->whereNull('read_at')->count();

        return $response->setData($body);
    }

    public function read(Request $request, string $notification): JsonResponse
    {
        $row = CustomerNotification::query()->where('customer_id', $request->user()->id)->where('public_id', $notification)->firstOrFail();

        if ($row->read_at === null) {
            $row->update(['read_at' => now()]);
        }

        return ApiResponse::success(CustomerNotificationResource::make($row));
    }

    public function readAll(Request $request): JsonResponse
    {
        $count = CustomerNotification::query()->where('customer_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return ApiResponse::success(['updated' => $count]);
    }
}
