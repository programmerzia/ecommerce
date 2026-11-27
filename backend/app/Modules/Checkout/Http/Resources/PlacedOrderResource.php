<?php

namespace App\Modules\Checkout\Http\Resources;

use App\Modules\Orders\Contracts\PlacedOrder;
use App\Modules\Payments\Contracts\StartedPayment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @property array{order: PlacedOrder, payment: StartedPayment} $resource */
class PlacedOrderResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $o = $this->resource['order'];
        $p = $this->resource['payment'];

        return [
            'order' => [
                'id' => $o->publicId,
                'order_number' => $o->orderNumber,
                'status' => $o->status->value,
                'display_status' => $o->displayStatus,
                'grand_total' => $o->grandTotal,
                'placed_at' => $o->placedAt->toIso8601String(),
            ],
            'payment' => [
                'id' => $p->publicId,
                'method' => $p->method,
                'status' => $p->status->value,
                'amount' => $p->amount,
                'redirect_url' => $p->redirectUrl,
            ],
        ];
    }
}
