<?php

namespace App\Modules\Geo\Models;

use App\Platform\Money\MoneyCast;
use Illuminate\Database\Eloquent\Model;

class DeliveryZone extends Model
{
    public const INSIDE_DHAKA = 'inside_dhaka';

    public const DHAKA_SUBURBS = 'dhaka_suburbs';

    public const OUTSIDE_DHAKA = 'outside_dhaka';

    protected $fillable = ['code', 'name_en', 'name_bn', 'base_fee', 'eta_min_days', 'eta_max_days', 'cod_available', 'is_active'];

    protected function casts(): array
    {
        return [
            'base_fee' => MoneyCast::class,
            'cod_available' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}
