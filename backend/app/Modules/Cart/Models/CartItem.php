<?php

namespace App\Modules\Cart\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** `quantity` is what the customer asked for; what they can buy now is decided when the cart is priced. */
class CartItem extends Model
{
    protected $fillable = ['cart_id', 'variant_id', 'quantity', 'unit_price_at_add'];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'unit_price_at_add' => MoneyCast::class];
    }
}
