<?php

namespace App\Modules\Payments\Actions;

use App\Modules\Orders\Contracts\OrderHistory;
use App\Modules\Payments\Contracts\PaymentIntent;
use App\Modules\Payments\Contracts\StartedPayment;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentAttempt;
use App\Modules\Payments\Support\GatewayRegistry;
use App\Platform\Audit\Audit;
use App\Platform\Http\ApiException;
use Illuminate\Support\Facades\DB;

/**
 * Creates an order's payment through its method's driver (OrderPayments::start). Inside the caller's
 * transaction. Only COD exists: its driver makes no call. An online driver's initiate() is an HTTP call and
 * must not run inside the place-order transaction: PAY-03 moves it after commit (payment row `initiated`
 * first, then the call, then the attempt), keeping this method's contract.
 */
class StartPayment
{
    public function __construct(private GatewayRegistry $gateways, private OrderHistory $history) {}

    public function handle(PaymentIntent $intent): StartedPayment
    {
        $method = $this->gateways->method($intent->method);
        if ($method === null || ! $method->enabled) {
            throw new ApiException('PAYMENT_METHOD_UNAVAILABLE', __('This payment method is not available.'), 422, ['payment_method' => $intent->method]);
        }

        $initiation = $this->gateways->driver($method->provider)->initiate($intent);

        return DB::transaction(function () use ($intent, $method, $initiation) {
            $payment = Payment::query()->create([
                'public_id' => $intent->paymentPublicId,
                'order_id' => $intent->orderId,
                'method' => $method->code,
                'provider' => $method->provider,
                'amount' => $intent->amount,
                'status' => $initiation->status,
            ]);

            if ($initiation->createsAttempt) {
                PaymentAttempt::query()->create([
                    'payment_id' => $payment->id,
                    'provider' => $method->provider,
                    'provider_reference' => $initiation->providerReference,
                    'amount' => $intent->amount,
                    'status' => $initiation->status,
                    'redirect_url' => $initiation->redirectUrl,
                    'request_payload' => $initiation->requestPayload,
                    'expires_at' => $initiation->expiresAt,
                ]);
            }

            $this->history->record($intent->orderId, OrderHistory::MACHINE_PAYMENT, null, $initiation->status->value, $intent->actor);
            Audit::record('payment.created', $payment, null, [
                'order_id' => $intent->orderId, 'method' => $method->code, 'status' => $initiation->status->value, 'amount' => $intent->amount->poisha,
            ]);

            return new StartedPayment($payment->id, $payment->public_id, $method->code, $initiation->status, $intent->amount, $initiation->redirectUrl);
        });
    }
}
