<?php

use App\Modules\Cms\Queries\HomeFeed;
use App\Modules\Reporting\Queries\DashboardReport;

/*
 * The production cache stores serialized values and refuses to rebuild objects
 * (cache.serializable_classes = false), so cached reads must hold plain arrays.
 */
function containsObject(mixed $value): bool
{
    if (is_object($value)) {
        return true;
    }
    if (is_array($value)) {
        foreach ($value as $item) {
            if (containsObject($item)) {
                return true;
            }
        }
    }

    return false;
}

it('caches the dashboard as plain arrays', function () {
    DashboardReport::forget();

    expect(containsObject(DashboardReport::get()))->toBeFalse()
        ->and(DashboardReport::get()['sales']['today']['amount'])->toHaveKeys(['amount', 'currency']);
});

it('caches the home feed as plain arrays', function () {
    expect(containsObject(HomeFeed::get()))->toBeFalse();
});
