<?php

namespace App\Modules\Shipping\Models;

use Illuminate\Database\Eloquent\Model;

/** A courier provider. `code` picks its driver (config/shipping.php). */
class Courier extends Model
{
    protected $fillable = ['code', 'name', 'is_enabled', 'cod_fee_bps', 'config'];

    protected function casts(): array
    {
        return ['is_enabled' => 'boolean', 'cod_fee_bps' => 'integer', 'config' => 'array'];
    }
}
