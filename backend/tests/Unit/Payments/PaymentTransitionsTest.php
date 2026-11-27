<?php

use App\Modules\Payments\Contracts\PaymentStatus as S;
use App\Modules\Payments\Support\PaymentTransitions;

/** ADR-012 / APP_FLOW §7.2, written out independently of PaymentTransitions::map(). */
const PAYMENT_ALLOWED = [
    'pending' => ['paid', 'cancelled'],
    'initiated' => ['processing', 'failed', 'cancelled'],
    'processing' => ['paid', 'failed'],
    'failed' => ['initiated'],
    'paid' => ['partially_refunded', 'refunded'],
    'partially_refunded' => ['refunded'],
    'cancelled' => [],
    'refunded' => [],
];

it('allows exactly the moves of the payment diagram, for every from/to pair', function (S $from, S $to) {
    expect(PaymentTransitions::allows($from, $to))->toBe(in_array($to->value, PAYMENT_ALLOWED[$from->value], true));
})->with(function () {
    foreach (S::cases() as $from) {
        foreach (S::cases() as $to) {
            yield "{$from->value} -> {$to->value}" => [$from, $to];
        }
    }
});
