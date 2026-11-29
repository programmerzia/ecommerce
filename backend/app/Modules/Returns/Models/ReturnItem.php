<?php

namespace App\Modules\Returns\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** One returned line: the requested quantity, the reason and, once received, what came back in which condition. */
class ReturnItem extends Model
{
    protected $fillable = [
        'return_id', 'order_item_id', 'variant_id', 'sku', 'name_en', 'name_bn', 'variant_label_en', 'variant_label_bn',
        'quantity', 'reason_code', 'note', 'resellable_quantity', 'damaged_quantity', 'refund_amount',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'resellable_quantity' => 'integer',
            'damaged_quantity' => 'integer',
            'refund_amount' => MoneyCast::class,
        ];
    }

    public function receivedQuantity(): int
    {
        return $this->resellable_quantity + $this->damaged_quantity;
    }
}
