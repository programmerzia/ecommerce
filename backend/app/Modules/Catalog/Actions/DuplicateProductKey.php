<?php

namespace App\Modules\Catalog\Actions;

use App\Platform\Http\ApiException;

/**
 * A slug or SKU was taken by a concurrent request between validation and insert: the unique index
 * caught it. Reported as a validation failure, like the check that normally catches it first.
 */
final class DuplicateProductKey
{
    public static function exception(): ApiException
    {
        $message = __('The slug or a SKU is already in use.');

        return new ApiException('VALIDATION_FAILED', $message, 422, ['slug' => [$message]]);
    }
}
