<?php

namespace App\Modules\Returns\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A return as its customer (or the guest who made it) sees it. No staff ids. */
class ReturnResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ReturnPresenter::base($this->resource);
    }
}
