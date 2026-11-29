<?php

namespace App\Modules\Identity\Actions;

use App\Modules\Geo\Contracts\DeliveryZoneResolver;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerAddress;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Creates or replaces a saved address and keeps exactly one default per customer (FND-04). */
class SaveAddress
{
    public function __construct(private DeliveryZoneResolver $zones) {}

    /** @param  array<string, mixed>  $data  validated by AddressRequest */
    public function create(Customer $customer, array $data): CustomerAddress
    {
        $this->checkLocation($data);

        return DB::transaction(function () use ($customer, $data) {
            // Serialise this customer's address writes: the limit and the single default are read-then-write rules.
            Customer::query()->whereKey($customer->id)->lockForUpdate()->value('id');

            $count = CustomerAddress::query()->where('customer_id', $customer->id)->count();
            if ($count >= CustomerAddress::MAX_PER_CUSTOMER) {
                throw new ApiException('ADDRESS_LIMIT_REACHED', __('You can save up to :max addresses', ['max' => CustomerAddress::MAX_PER_CUSTOMER]), 422);
            }

            $makeDefault = $count === 0 || ($data['is_default'] ?? false);
            if ($makeDefault) {
                $this->clearDefault($customer->id);
            }

            return CustomerAddress::create(['customer_id' => $customer->id, 'is_default' => $makeDefault] + $data)->refresh();
        }, 3);
    }

    /** @param  array<string, mixed>  $data  validated by AddressRequest */
    public function update(CustomerAddress $address, array $data): CustomerAddress
    {
        $this->checkLocation($data);

        return DB::transaction(function () use ($address, $data) {
            Customer::query()->whereKey($address->customer_id)->lockForUpdate()->value('id');
            $address->refresh();

            // The default cannot be switched off here: pick another address as default instead.
            $makeDefault = $address->is_default || ($data['is_default'] ?? false);
            if ($makeDefault && ! $address->is_default) {
                $this->clearDefault($address->customer_id);
            }

            $address->update(['is_default' => $makeDefault] + $data);

            return $address->refresh();
        }, 3);
    }

    private function clearDefault(int $customerId): void
    {
        CustomerAddress::query()->where('customer_id', $customerId)->where('is_default', true)->update(['is_default' => false]);
    }

    /**
     * The upazila must exist and be deliverable, and the division and district sent with it must be its own.
     *
     * @param  array<string, mixed>  $data
     */
    private function checkLocation(array $data): void
    {
        $area = $this->zones->areaForUpazila((int) $data['upazila_id']);

        $errors = [];
        if ($area->districtId !== (int) $data['district_id']) {
            $errors['district_id'] = [__('The district does not match the upazila.')];
        }
        if ($area->divisionId !== (int) $data['division_id']) {
            $errors['division_id'] = [__('The division does not match the upazila.')];
        }
        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
