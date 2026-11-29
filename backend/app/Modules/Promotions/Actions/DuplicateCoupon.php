<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponScope;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** A copy of a coupon under a new code, switched off, with no uses, so staff can adjust it and turn it on. */
class DuplicateCoupon
{
    /** @param  string|null  $code  the new code; by default the old one + `-COPY` (and a number when that is taken too) */
    public function handle(Coupon $source, ?string $code = null): Coupon
    {
        return DB::transaction(function () use ($source, $code) {
            $copy = $source->replicate(['used_count']);
            $copy->code = $code ?? $this->freeCode($source->code);
            $copy->is_active = false;
            $copy->used_count = 0;
            $copy->save();

            $rows = CouponScope::query()->where('coupon_id', $source->id)->get(['scope_type', 'scope_id'])
                ->map(fn ($s) => ['coupon_id' => $copy->id, 'scope_type' => $s->scope_type, 'scope_id' => $s->scope_id])->all();
            if ($rows !== []) {
                CouponScope::query()->insert($rows);
            }

            Audit::record('coupon.duplicated', $copy, ['source_id' => $source->id], CouponWriter::snapshot($copy));

            return $copy->refresh()->load('scopes');
        });
    }

    private function freeCode(string $code): string
    {
        $base = substr($code, 0, 33).'-COPY';
        $candidate = $base;
        for ($n = 2; Coupon::query()->where('code', $candidate)->exists(); $n++) {
            $candidate = $base.$n;
        }

        return $candidate;
    }
}
