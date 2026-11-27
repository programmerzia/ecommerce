<?php

namespace App\Modules\Shipping\Contracts;

/**
 * One driver per courier (SHP-01), like Payments' PaymentGateway. Drivers translate between our shipment and
 * the courier; they never write tables: the Shipping actions do, from what a driver returns. A driver that
 * calls a courier API makes HTTP calls, so it runs from a queued job outside any database transaction
 * (SHP-05); the `manual` driver calls nothing and may run inline.
 *
 * - createParcel: book the parcel. Answers the consignment id, tracking URL and our initial status.
 * - cancelParcel: cancel a booking before pickup.
 * - track: ask the courier for the parcel's current state (the polling fallback of SHP-06).
 * - mapStatus: translate the courier's raw status text to ours; null when it means no change of state.
 */
interface CourierGateway
{
    public function code(): string;

    public function createParcel(ParcelRequest $request): BookedParcel;

    public function cancelParcel(string $consignmentId): void;

    /** Null when the courier has nothing to report (the manual driver always: staff record the status by hand). */
    public function track(string $consignmentId): ?TrackingUpdate;

    public function mapStatus(string $courierStatus): ?ShipmentStatus;
}
