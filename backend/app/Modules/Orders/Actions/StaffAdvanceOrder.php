<?php

namespace App\Modules\Orders\Actions;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;

/**
 * ORD-06: the staff transitions, one per endpoint (no free-form status field). Each names the only status it
 * may start from, so confirming an unpaid online order (`pending_payment`) is refused: only a verified payment
 * confirms that. Illegal moves surface as INVALID_STATUS_TRANSITION from OrderLifecycle.
 */
class StaffAdvanceOrder
{
    public function __construct(private OrderLifecycle $lifecycle, private ClearOrderReview $reviews) {}

    public function confirm(string $orderPublicId, int $staffId, ?string $note): void
    {
        $this->lifecycle->transition($orderPublicId, OrderStatus::Confirmed, Actor::staff($staffId), $note, OrderStatus::PendingConfirmation);
        $this->reviews->clearIfPending($orderPublicId, $staffId);   // confirming is the review decision (ORD-07)
    }

    public function process(string $orderPublicId, int $staffId, ?string $note): void
    {
        $this->lifecycle->transition($orderPublicId, OrderStatus::Processing, Actor::staff($staffId), $note, OrderStatus::Confirmed);
    }
}
