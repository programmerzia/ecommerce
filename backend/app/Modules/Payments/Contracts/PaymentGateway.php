<?php

namespace App\Modules\Payments\Contracts;

/**
 * One driver per provider (ADR-015). Cash on Delivery is a driver too. Drivers translate between our
 * payment and the provider; they never write tables: the Payments actions do, from what a driver returns.
 *
 * - initiate: start paying. COD answers `pending` with no redirect and no attempt. An online driver
 *   creates a gateway session (an HTTP call: it must run outside any database transaction) and answers
 *   `initiated` with the redirect URL and our provider reference.
 * - handleReturn / handleCallback: normalise what the browser return or the server notification carried.
 *   A notice is a hint, never proof of payment.
 * - query: ask the provider for the truth about one attempt. The only thing that may mark a payment paid.
 * - refund: ask the provider to refund an amount.
 */
interface PaymentGateway
{
    public function provider(): string;

    public function initiate(PaymentIntent $intent): GatewayInitiation;

    /** @param  array<string, mixed>  $input  query string or form fields of the browser return */
    public function handleReturn(array $input): GatewayNotice;

    /**
     * @param  array<string, mixed>  $payload  the decoded notification body
     * @param  array<string, string>  $headers
     */
    public function handleCallback(array $payload, array $headers): GatewayNotice;

    public function query(string $providerReference): GatewayVerification;

    public function refund(GatewayRefundRequest $request): GatewayRefundResult;
}
