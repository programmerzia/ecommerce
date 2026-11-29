<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;
use Carbon\CarbonInterface;

final readonly class RefundView
{
    public function __construct(
        public int $id,
        public string $publicId,
        public string $paymentPublicId,
        public int $orderId,
        public ?int $returnId,
        public Money $amount,
        public string $method,
        public RefundStatus $status,
        public ?string $reference,
        public ?string $note,
        public ?int $staffId,
        public ?CarbonInterface $completedAt,
        public CarbonInterface $createdAt,
    ) {}

    /** @return array<string, mixed> the JSON shape every resource uses */
    public function toArray(): array
    {
        return [
            'id' => $this->publicId,
            'payment_id' => $this->paymentPublicId,
            'amount' => $this->amount,
            'method' => $this->method,
            'status' => $this->status->value,
            'reference' => $this->reference,
            'note' => $this->note,
            'staff_id' => $this->staffId,
            'completed_at' => $this->completedAt?->toIso8601String(),
            'created_at' => $this->createdAt->toIso8601String(),
        ];
    }
}
