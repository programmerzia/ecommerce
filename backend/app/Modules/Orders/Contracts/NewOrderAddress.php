<?php

namespace App\Modules\Orders\Contracts;

final readonly class NewOrderAddress
{
    public function __construct(
        public string $recipientName,
        public string $phone,
        public int $divisionId,
        public string $divisionNameEn,
        public string $divisionNameBn,
        public int $districtId,
        public string $districtNameEn,
        public string $districtNameBn,
        public int $upazilaId,
        public string $upazilaNameEn,
        public string $upazilaNameBn,
        public string $addressLine,
        public ?string $landmark,
    ) {}
}
