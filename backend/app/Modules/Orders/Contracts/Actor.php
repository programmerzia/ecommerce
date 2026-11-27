<?php

namespace App\Modules\Orders\Contracts;

/**
 * Who caused a status change, as written to `order_status_history.actor_type/actor_id`:
 * a customer (id null for a guest), a staff member, or the system (jobs, callbacks, schedules).
 */
final readonly class Actor
{
    public const CUSTOMER = 'customer';

    public const STAFF = 'staff';

    public const SYSTEM = 'system';

    private function __construct(public string $type, public ?int $id) {}

    /** @param  int|null  $customerId  null for a guest */
    public static function customer(?int $customerId): self
    {
        return new self(self::CUSTOMER, $customerId);
    }

    public static function staff(int $staffId): self
    {
        return new self(self::STAFF, $staffId);
    }

    public static function system(): self
    {
        return new self(self::SYSTEM, null);
    }
}
