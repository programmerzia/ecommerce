<?php

namespace App\Modules\Payments\Gateways;

use App\Modules\Payments\Contracts\GatewayInitiation;
use App\Modules\Payments\Contracts\GatewayNotice;
use App\Modules\Payments\Contracts\GatewayRefundRequest;
use App\Modules\Payments\Contracts\GatewayRefundResult;
use App\Modules\Payments\Contracts\GatewayVerification;
use App\Modules\Payments\Contracts\PaymentGateway;
use App\Modules\Payments\Contracts\PaymentIntent;
use App\Modules\Payments\Contracts\PaymentStatus;
use LogicException;

/**
 * Cash on Delivery as a driver (ADR-015). Nothing is sent anywhere: the payment starts `pending` and is
 * marked paid when the courier reports the parcel delivered (PAY-09). There is no gateway to return from,
 * call back or refund through; COD refunds are recorded manually by accounts (PAY-08, CONTEXT §6 #7).
 */
class CashOnDeliveryGateway implements PaymentGateway
{
    public const PROVIDER = 'cod';

    public function provider(): string
    {
        return self::PROVIDER;
    }

    public function initiate(PaymentIntent $intent): GatewayInitiation
    {
        return new GatewayInitiation(status: PaymentStatus::Pending, createsAttempt: false);
    }

    public function handleReturn(array $input): GatewayNotice
    {
        throw new LogicException('Cash on delivery has no gateway return.');
    }

    public function handleCallback(array $payload, array $headers): GatewayNotice
    {
        throw new LogicException('Cash on delivery has no gateway callback.');
    }

    /** The provider of COD is the courier: until delivery is reported the cash is still to be collected. */
    public function query(string $providerReference): GatewayVerification
    {
        return new GatewayVerification(status: PaymentStatus::Pending);
    }

    public function refund(GatewayRefundRequest $request): GatewayRefundResult
    {
        throw new LogicException('Cash on delivery refunds are recorded manually (PAY-08).');
    }
}
