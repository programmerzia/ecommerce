<?php

namespace App\Modules\Promotions\Queries;

use App\Modules\Promotions\Enums\CouponStatus;
use App\Modules\Promotions\Http\Requests\ListCouponsRequest;
use App\Modules\Promotions\Models\Coupon;
use App\Platform\Http\Sorting;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

final class CouponQueries
{
    public const PUBLIC_LIMIT = 50;

    /** @param  array<string, mixed>  $filters  validated by ListCouponsRequest */
    public static function adminList(array $filters, int $perPage): LengthAwarePaginator
    {
        $now = now();

        return Coupon::query()->withUsageStats()->with('scopes:id,coupon_id,scope_type,scope_id')
            ->when($filters['q'] ?? null, function ($query, $q) {
                $like = '%'.addcslashes($q, '\\%_').'%';
                $query->where(fn ($w) => $w->where('code', 'like', $like)->orWhere('name_en', 'like', $like)->orWhere('name_bn', 'like', $like));
            })
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->when(isset($filters['status']), fn ($query) => $query->withStatus(CouponStatus::from($filters['status']), $now))
            ->when(array_key_exists('is_public', $filters), fn ($query) => $query->where('is_public', (bool) $filters['is_public']))
            ->tap(fn ($query) => Sorting::apply($query, $filters['sort'] ?? null, ListCouponsRequest::SORTS, '-created_at'))
            ->paginate($perPage);
    }

    /** Public, switched on, inside the window, uses left. Ending soonest first (open-ended last), at most 50. */
    public static function publicList(): Collection
    {
        return Coupon::query()->usableAt(now())->where('is_public', true)->withCount('scopes')
            ->orderByRaw('ends_at IS NULL')->orderBy('ends_at')->orderByDesc('id')
            ->limit(self::PUBLIC_LIMIT)
            ->get();
    }
}
