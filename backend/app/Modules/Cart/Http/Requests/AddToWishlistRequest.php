<?php

namespace App\Modules\Cart\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AddToWishlistRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;   // route is auth:customer
    }

    public function rules(): array
    {
        return ['product_id' => ['required', 'integer', 'min:1']];
    }
}
