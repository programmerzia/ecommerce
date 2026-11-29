<?php

namespace App\Modules\Returns\Http\Requests;

use App\Modules\Returns\Support\ReturnReason;
use App\Platform\Support\BdPhone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * POST /orders/{id}/returns (signed-in customer). Lines, reasons, optional photos (paths of the customer's own
 * `return` uploads) and where the money should go. A bKash or Nagad account is a Bangladeshi mobile number and is
 * stored normalised (`8801XXXXXXXXX`); a bank account needs the account name and the bank.
 */
class StoreReturnRequest extends FormRequest
{
    public const REFUND_METHODS = ['bkash', 'nagad', 'bank'];

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $user = $this->user('customer');

        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.order_item_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            'items.*.reason_code' => ['required', 'string', Rule::enum(ReturnReason::class)],
            'items.*.note' => ['nullable', 'string', 'max:500'],
            'images' => ['sometimes', 'array', 'max:5'],
            'images.*' => ['string', 'max:255', 'distinct', $user === null
                ? Rule::prohibitedIf(true)
                : Rule::exists('uploads', 'path')->where('purpose', 'return')->whereNull('attached_at')
                    ->where('uploader_type', $user->getMorphClass())->where('uploader_id', $user->getKey())],
            'refund_method' => ['required', 'string', Rule::in(self::REFUND_METHODS)],
            'refund_account_number' => ['required', 'string', 'max:40'],
            'refund_account_name' => ['nullable', 'string', 'max:150', 'required_if:refund_method,bank'],
            'refund_bank_name' => ['nullable', 'string', 'max:150', 'required_if:refund_method,bank'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $v) {
            if (in_array($this->input('refund_method'), ['bkash', 'nagad'], true) && BdPhone::normalize((string) $this->input('refund_account_number')) === null) {
                $v->errors()->add('refund_account_number', __('Enter the bKash or Nagad account as a Bangladeshi mobile number.'));
            }
        }];
    }

    /** @return array<string, mixed> validated, account number normalised */
    public function payload(): array
    {
        $data = $this->validated();
        if (in_array($data['refund_method'], ['bkash', 'nagad'], true)) {
            $data['refund_account_number'] = BdPhone::normalize($data['refund_account_number']);
        }
        $data['items'] = array_map(fn ($i) => [...$i, 'order_item_id' => (int) $i['order_item_id'], 'quantity' => (int) $i['quantity']], $data['items']);

        return $data;
    }
}
