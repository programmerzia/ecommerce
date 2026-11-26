<?php

namespace App\Modules\Cart\Http\Requests;

use App\Modules\Cart\Support\CartOwner;
use Illuminate\Foundation\Http\FormRequest;

/** Base of every cart request: no permission to check (any shopper has a cart), and it knows whose cart this is. */
class CartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [];
    }

    public function owner(bool $required = true): ?CartOwner
    {
        return CartOwner::fromRequest($this, $required);
    }
}
