<?php

namespace App\Modules\Payments\Support;

use App\Modules\Orders\Contracts\Actor;
use App\Modules\Payments\Actions\StartPayment;
use App\Modules\Payments\Actions\TransitionPayment;
use App\Modules\Payments\Contracts\OrderPayments;
use App\Modules\Payments\Contracts\PaymentIntent;
use App\Modules\Payments\Contracts\PaymentMethodOption;
use App\Modules\Payments\Contracts\PaymentStatus;
use App\Modules\Payments\Contracts\StartedPayment;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentAttempt;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** OrderPayments: the module's public face, delegating to its Actions. */
class PaymentService implements OrderPayments
{
    public function __construct(
        private GatewayRegistry $gateways,
        private StartPayment $starter,
        private TransitionPayment $transitions,
    ) {}

    public function methods(): array
    {
        return $this->gateways->methods();
    }

    public function method(string $code): ?PaymentMethodOption
    {
        return $this->gateways->method($code);
    }

    public function start(PaymentIntent $intent): StartedPayment
    {
        return $this->starter->handle($intent);
    }

    public function transition(string $paymentPublicId, PaymentStatus $to, Actor $actor, ?string $note = null): PaymentStatus
    {
        return $this->transitions->handle($paymentPublicId, $to, $actor, $note);
    }

    public function forOrders(array $orderIds): array
    {
        if ($orderIds === []) {
            return [];
        }

        $payments = Payment::query()->whereIn('order_id', $orderIds)->orderBy('id')
            ->get(['id', 'public_id', 'order_id', 'method', 'status', 'amount']);
        $redirects = PaymentAttempt::query()->whereIn('payment_id', $payments->pluck('id'))
            ->where('status', PaymentStatus::Initiated->value)->orderBy('id')
            ->pluck('redirect_url', 'payment_id');

        $out = [];
        foreach ($payments as $p) {
            $out[$p->order_id] = new StartedPayment($p->id, $p->public_id, $p->method, $p->status, $p->amount,
                $p->status === PaymentStatus::Initiated ? ($redirects[$p->id] ?? null) : null);
        }

        return $out;
    }

    public function orderIdsWithStatus(PaymentStatus $status): Builder
    {
        return DB::table('payments')->where('status', $status->value)->select('order_id');
    }
}
