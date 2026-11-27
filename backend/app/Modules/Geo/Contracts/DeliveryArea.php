<?php

namespace App\Modules\Geo\Contracts;

use App\Platform\Money\Money;

/**
 * An upazila/thana with its district, division and governing delivery zone, as plain data: what Checkout
 * needs to price delivery and what Orders freezes as the address snapshot. Names in both languages.
 */
final readonly class DeliveryArea
{
    public function __construct(
        public int $upazilaId,
        public string $upazilaNameEn,
        public string $upazilaNameBn,
        public int $districtId,
        public string $districtNameEn,
        public string $districtNameBn,
        public int $divisionId,
        public string $divisionNameEn,
        public string $divisionNameBn,
        public string $zoneCode,
        public string $zoneNameEn,
        public string $zoneNameBn,
        /** The zone's delivery fee before any free-delivery rule. */
        public Money $baseFee,
        public int $etaMinDays,
        public int $etaMaxDays,
        public bool $codAvailable,
    ) {}
}
