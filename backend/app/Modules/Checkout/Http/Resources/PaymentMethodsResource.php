<?php

namespace App\Modules\Checkout\Http\Resources;

use App\Modules\Checkout\Support\MethodAvailability;
use App\Modules\Checkout\Support\Quote;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property array{quote: Quote, methods: list<MethodAvailability>} $resource */
class PaymentMethodsResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $quote = $this->resource['quote'];

        return [
            'methods' => array_map(fn (MethodAvailability $m) => [
                'code' => $m->method->code,
                'name_en' => $m->method->nameEn,
                'name_bn' => $m->method->nameBn,
                'online' => $m->method->online,
                'available' => $m->available,
                'reason' => $m->reason,
            ], $this->resource['methods']),
            'grand_total' => $quote->grandTotal,
            'cod_limit' => $quote->codLimit,
        ];
    }
}
