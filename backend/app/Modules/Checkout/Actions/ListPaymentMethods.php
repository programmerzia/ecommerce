<?php

namespace App\Modules\Checkout\Actions;

use App\Modules\Cart\Contracts\CartReader;
use App\Modules\Checkout\Support\MethodAvailability;
use App\Modules\Checkout\Support\Quote;
use App\Modules\Payments\Contracts\OrderPayments;
use Illuminate\Http\Request;

/**
 * GET /payment/methods. Every known method, with whether it can be used for this cart and address and why
 * not: `method_disabled` (switched off, or no provider driver yet), or for COD the first quote rule that
 * refuses it (zone, product, order value above the COD limit).
 */
class ListPaymentMethods
{
    public function __construct(private CartReader $carts, private BuildQuote $quotes, private OrderPayments $payments) {}

    /** @return array{quote: Quote, methods: list<MethodAvailability>} */
    public function handle(Request $request, int $upazilaId, ?int $customerId, ?string $phone = null): array
    {
        $quote = $this->quotes->handle($this->carts->forRequest($request), $upazilaId, 'cod', $customerId, $phone);

        $methods = array_map(function ($method) use ($quote) {
            if (! $method->enabled) {
                return new MethodAvailability($method, false, MethodAvailability::METHOD_DISABLED);
            }
            if ($method->code === 'cod' && ! $quote->codAvailable()) {
                return new MethodAvailability($method, false, $quote->codUnavailableReasons[0]);
            }

            return new MethodAvailability($method, true, null);
        }, $this->payments->methods());

        return ['quote' => $quote, 'methods' => $methods];
    }
}
