<?php

namespace App\Modules\Engagement\Enums;

enum TicketCategory: string
{
    case Order = 'order';
    case Payment = 'payment';
    case Delivery = 'delivery';
    case Return = 'return';
    case Product = 'product';
    case Other = 'other';

    /** @return array{en: string, bn: string} */
    public function labels(): array
    {
        return match ($this) {
            self::Order => ['en' => 'Order', 'bn' => 'অর্ডার'],
            self::Payment => ['en' => 'Payment', 'bn' => 'পেমেন্ট'],
            self::Delivery => ['en' => 'Delivery', 'bn' => 'ডেলিভারি'],
            self::Return => ['en' => 'Return or refund', 'bn' => 'রিটার্ন বা রিফান্ড'],
            self::Product => ['en' => 'Product', 'bn' => 'পণ্য'],
            self::Other => ['en' => 'Other', 'bn' => 'অন্যান্য'],
        };
    }
}
