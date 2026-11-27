<?php

namespace App\Modules\Orders\Support;

/** Why an order was flagged for manual review (stored in `order_risk_checks.reasons`). */
enum RiskReason: string
{
    /** The customer's or the delivery contact's phone is on the blocklist (blocked after the order was placed). */
    case PhoneBlocklisted = 'phone_blocklisted';

    /** The COD total is above the `cod_review_threshold` setting. */
    case CodValueOverThreshold = 'cod_value_over_threshold';
}
