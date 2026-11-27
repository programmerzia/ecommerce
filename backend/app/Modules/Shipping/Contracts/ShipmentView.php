<?php

namespace App\Modules\Shipping\Contracts;

use App\Platform\Money\Money;
use Carbon\CarbonInterface;

/**
 * A shipment as other modules see it (Orders shows it on the order). `note` and the events' `message` are
 * internal staff text: a customer-facing view must leave them out.
 */
final readonly class ShipmentView
{
    /**
     * @param  list<array{order_item_id: int, quantity: int}>  $items
     * @param  list<ShipmentEventView>  $events  oldest first
     */
    public function __construct(
        public int $id,
        public string $publicId,
        public int $orderId,
        public string $courierCode,
        public string $courierName,
        public string $consignmentId,
        public ?string $trackingUrl,
        public ShipmentStatus $status,
        public Money $codAmount,
        public ?int $weightGrams,
        public ?string $note,
        public CarbonInterface $bookedAt,
        public ?CarbonInterface $pickedUpAt,
        public ?CarbonInterface $deliveredAt,
        public ?CarbonInterface $returnedAt,
        public ?CarbonInterface $cancelledAt,
        public array $items,
        public array $events,
    ) {}
}
