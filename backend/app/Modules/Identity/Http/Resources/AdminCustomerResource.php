<?php

namespace App\Modules\Identity\Http\Resources;

use App\Modules\Orders\Contracts\CustomerOrders;
use App\Platform\Money\Money;
use App\Platform\Support\BdPhone;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A customer as staff see them (list row and detail head). Addressed by public id. */
class AdminCustomerResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $orders = $this->orderSummary();

        return [
            'id' => $this->public_id,
            'name' => $this->name,
            'phone' => BdPhone::local($this->phone),
            'email' => $this->email,
            'locale' => $this->locale,
            'status' => $this->status,
            'phone_verified' => $this->phone_verified_at !== null,
            'orders_count' => $orders['orders'],
            'total_spent' => $orders['spent'],
            'last_order_at' => $orders['last_order_at']?->toIso8601String(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }

    /**
     * The customer's order totals (Orders' contract): taken from `order_summary` when the list already loaded the
     * whole page in one query, asked for one customer otherwise (detail, block, unblock).
     *
     * @return array{orders: int, cancelled: int, spent: Money, last_order_at: CarbonInterface|null}
     */
    private function orderSummary(): array
    {
        return $this->resource->getAttributes()['order_summary'] ?? app(CustomerOrders::class)->summary($this->resource->id);
    }
}
