<?php

namespace App\Modules\Payments\Contracts;

use App\Platform\Money\Money;

/** A refund staff asked for. The payment is named by its public id, or by its order (one payment per order). */
final readonly class RefundRequest
{
    public const METHOD_ORIGINAL = 'original';

    /** Recorded by hand: the money was sent outside the system. */
    public const MANUAL_METHODS = ['bkash', 'nagad', 'bank', 'cash'];

    public function __construct(
        public Money $amount,
        /** `original` (back through the payment's gateway) or one of MANUAL_METHODS. */
        public string $method,
        public int $staffId,
        public ?string $paymentPublicId = null,
        public ?int $orderId = null,
        /** The return this refund settles (RET-03), if any. */
        public ?int $returnId = null,
        /** The bKash / Nagad transaction id, bank reference or cash receipt number of a manual refund. */
        public ?string $reference = null,
        public ?string $note = null,
    ) {}
}
