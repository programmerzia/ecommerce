<?php

namespace App\Modules\Checkout\Actions;

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Checkout\Support\Quote;
use Illuminate\Http\Request;

/** POST /checkout/calculate. The Request only identifies whose cart it is (Cart's contract resolves the owner). */
class CalculateQuote
{
    public function __construct(private CartReader $carts, private BuildQuote $quotes) {}

    public function handle(Request $request, int $upazilaId, string $paymentMethod, ?int $customerId, ?string $phone = null): Quote
    {
        return $this->quotes->handle($this->carts->forRequest($request), $upazilaId, $paymentMethod, $customerId, $phone);
    }
}
