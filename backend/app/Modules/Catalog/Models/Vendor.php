<?php

namespace App\Modules\Catalog\Models;

use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use LogicException;

/** A seller. Only the single house vendor exists until the marketplace phase (ADR-016). */
class Vendor extends Model
{
    use HasPublicId;

    protected $fillable = ['slug', 'business_name', 'owner_name', 'phone', 'email', 'status', 'is_house'];

    protected function casts(): array
    {
        return ['is_house' => 'boolean'];
    }

    /** Id of the seeded house vendor, which owns every product until the marketplace opens. */
    public static function houseId(): int
    {
        return self::query()->where('is_house', true)->value('id')
            ?? throw new LogicException('The house vendor is missing: run HouseVendorSeeder.');
    }
}
