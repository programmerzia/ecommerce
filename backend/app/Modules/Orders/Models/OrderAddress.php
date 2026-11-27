<?php

namespace App\Modules\Orders\Models;

use Illuminate\Database\Eloquent\Model;

/** The delivery address frozen at placement, with the location names in both languages. */
class OrderAddress extends Model
{
    protected $fillable = [
        'order_id', 'recipient_name', 'phone', 'division_id', 'district_id', 'upazila_id', 'division_name_en',
        'division_name_bn', 'district_name_en', 'district_name_bn', 'upazila_name_en', 'upazila_name_bn',
        'address_line', 'landmark',
    ];
}
