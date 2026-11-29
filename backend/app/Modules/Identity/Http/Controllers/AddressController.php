<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Modules\Identity\Actions\DeleteAddress;
use App\Modules\Identity\Actions\SaveAddress;
use App\Modules\Identity\Actions\SetDefaultAddress;
use App\Modules\Identity\Http\Requests\AddressRequest;
use App\Modules\Identity\Http\Resources\CustomerAddressResource;
use App\Modules\Identity\Models\CustomerAddress;
use App\Platform\Http\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** FND-04. Every query goes through the signed-in customer, so another customer's address is a 404. */
class AddressController
{
    public function index(Request $request): JsonResponse
    {
        $addresses = CustomerAddress::query()->where('customer_id', $request->user()->id)->orderByDesc('is_default')->orderByDesc('id')->get();

        return ApiResponse::success(CustomerAddressResource::collection($addresses));
    }

    public function store(AddressRequest $request, SaveAddress $action): JsonResponse
    {
        return ApiResponse::created(CustomerAddressResource::make($action->create($request->user(), $request->addressData())), __('Address saved'));
    }

    public function update(AddressRequest $request, string $id, SaveAddress $action): JsonResponse
    {
        return ApiResponse::success(CustomerAddressResource::make($action->update($this->own($request, $id), $request->addressData())), __('Address updated'));
    }

    public function destroy(Request $request, string $id, DeleteAddress $action): JsonResponse
    {
        $action->handle($this->own($request, $id));

        return ApiResponse::success(null, __('Address deleted'));
    }

    public function makeDefault(Request $request, string $id, SetDefaultAddress $action): JsonResponse
    {
        return ApiResponse::success(CustomerAddressResource::make($action->handle($this->own($request, $id))), __('Default address updated'));
    }

    private function own(Request $request, string $id): CustomerAddress
    {
        return CustomerAddress::query()->where('customer_id', $request->user()->id)->where('public_id', $id)->firstOrFail();
    }
}
