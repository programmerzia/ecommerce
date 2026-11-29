<?php

namespace App\Modules\Notifications\Database\Seeders;

use App\Modules\Notifications\Models\NotificationTemplate;
use App\Modules\Notifications\Support\NotificationEvents as E;
use Illuminate\Database\Seeder;

/**
 * Default SMS templates. Idempotent and non-destructive: a template that exists (possibly edited by an admin) is left
 * alone. English stays under 160 GSM characters and Bangla under two Unicode segments (134) with a typical store name.
 */
class NotificationTemplatesSeeder extends Seeder
{
    public function run(): void
    {
        foreach (self::defaults() as $event => [$en, $bn]) {
            NotificationTemplate::firstOrCreate(
                ['event' => $event, 'channel' => 'sms'],
                ['body_en' => $en, 'body_bn' => $bn, 'is_active' => true],
            );
        }
    }

    /** @return array<string, array{string, string}> */
    public static function defaults(): array
    {
        return [
            E::ORDER_PLACED => [
                '{store}: We received your order {order_number} (total {total}). We will confirm it shortly. Thank you!',
                '{store}: আপনার অর্ডার {order_number} পেয়েছি (মোট {total})। শীঘ্রই নিশ্চিত করব। ধন্যবাদ!',
            ],
            E::ORDER_CONFIRMED => [
                '{store}: Your order {order_number} is confirmed and we are preparing it. Thank you!',
                '{store}: আপনার অর্ডার {order_number} নিশ্চিত হয়েছে, আমরা প্রস্তুত করছি। ধন্যবাদ!',
            ],
            E::ORDER_CANCELLED => [
                '{store}: Your order {order_number} has been cancelled. If this was not you, please contact us.',
                '{store}: আপনার অর্ডার {order_number} বাতিল হয়েছে। আপনি না চাইলে আমাদের জানান।',
            ],
            E::SHIPMENT_DISPATCHED => [
                '{store}: Order {order_number} is on its way with {courier}. Track: {tracking_url}',
                '{store}: অর্ডার {order_number} {courier}-এর মাধ্যমে পাঠানো হয়েছে। ট্র্যাক: {tracking_url}',
            ],
            E::SHIPMENT_OUT_FOR_DELIVERY => [
                '{store}: Order {order_number} is out for delivery today. Please keep your phone on.',
                '{store}: অর্ডার {order_number} আজ ডেলিভারির জন্য বের হয়েছে। ফোন চালু রাখুন।',
            ],
            E::SHIPMENT_DELIVERED => [
                '{store}: Order {order_number} was delivered. Thank you for shopping with us!',
                '{store}: অর্ডার {order_number} পৌঁছে গেছে। আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!',
            ],
            E::SHIPMENT_RETURNED => [
                '{store}: Order {order_number} could not be delivered and is coming back to us. We will contact you.',
                '{store}: অর্ডার {order_number} পৌঁছানো যায়নি, আমাদের কাছে ফিরে আসছে। আমরা যোগাযোগ করব।',
            ],
            E::SUPPORT_REPLY => [
                '{store}: We replied to your support request {ticket_number}. Please open your account to read it.',
                '{store}: আপনার সাপোর্ট অনুরোধ {ticket_number}-এর উত্তর দিয়েছি। পড়তে আপনার অ্যাকাউন্ট দেখুন।',
            ],
        ];
    }
}
