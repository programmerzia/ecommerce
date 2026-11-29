<?php

namespace App\Modules\Returns\Support;

use App\Modules\Returns\Contracts\ReturnDirectory;
use App\Modules\Returns\Models\OrderReturn;

class EloquentReturnDirectory implements ReturnDirectory
{
    public function publicIds(array $returnIds): array
    {
        return $returnIds === [] ? [] : OrderReturn::query()->whereIn('id', $returnIds)->pluck('public_id', 'id')->all();
    }
}
