<?php

namespace App\Modules\Catalog\Models;

use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;

/** A seller. Only the single house vendor exists until the marketplace phase (ADR-016). */
class Vendor extends Model
{
    use HasPublicId;

    protected $fillable = ['slug', 'business_name', 'owner_name', 'phone', 'email', 'status', 'is_house'];

    protected function casts(): array
    {
        return ['is_house' => 'boolean'];
    }
}
