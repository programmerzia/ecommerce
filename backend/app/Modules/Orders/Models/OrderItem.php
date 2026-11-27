<?php

namespace App\Modules\Orders\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

/** A frozen line: names, SKU, image copy, prices and cost as they were at placement. Never joined to Catalog to render. */
class OrderItem extends Model
{
    protected $fillable = [
        'order_id', 'vendor_order_id', 'product_id', 'variant_id', 'sku', 'name_en', 'name_bn', 'variant_label_en',
        'variant_label_bn', 'image_path', 'quantity', 'unit_price', 'purchase_cost', 'discount_amount', 'tax_amount',
        'line_total', 'returned_quantity',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => MoneyCast::class,
            'purchase_cost' => MoneyCast::class,
            'discount_amount' => MoneyCast::class,
            'tax_amount' => MoneyCast::class,
            'line_total' => MoneyCast::class,
        ];
    }
}
