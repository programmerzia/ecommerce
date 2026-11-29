<?php

namespace App\Modules\Returns\Http\Resources;

use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Payments\Contracts\RefundView;
use App\Modules\Returns\Contracts\ReturnStatus;
use App\Modules\Returns\Support\ReturnTransitions;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A return for staff: the customer view plus who reviewed and received it, its refunds and the next allowed moves. */
class AdminReturnResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var list<RefundView> $refunds */
        $refunds = $this->relationLoaded('refunds') ? $this->getRelation('refunds') : [];
        $names = app(StaffDirectory::class)->names(array_values(array_filter([$this->reviewed_by, $this->received_by])));

        return [
            ...ReturnPresenter::base($this->resource),
            'customer_id' => $this->customer_id,
            'customer_phone' => $this->customer_phone,
            'reviewed_by' => $this->reviewed_by,
            'reviewed_by_name' => $this->reviewed_by === null ? null : ($names[$this->reviewed_by] ?? null),
            'received_by' => $this->received_by,
            'received_by_name' => $this->received_by === null ? null : ($names[$this->received_by] ?? null),
            'refunds' => array_map(fn (RefundView $r) => $r->toArray(), $refunds),
            'next_statuses' => array_map(fn (ReturnStatus $s) => $s->value, ReturnTransitions::map()[$this->status->value]),
        ];
    }
}
