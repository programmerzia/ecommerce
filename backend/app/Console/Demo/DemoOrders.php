<?php

namespace App\Console\Demo;

use App\Modules\Identity\Models\Customer;
use App\Platform\Support\BdPhone;
use Closure;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Customers, orders and everything after a sale, driven through the real endpoints with the clock set to the moment
 * each step "happened", so order history, payments, shipments, stock movements, notifications and reports all carry
 * the right time. Re-running does nothing once the demo orders exist.
 */
final class DemoOrders
{
    private const CUSTOMERS = [
        // name, name_bn, join (days ago), primary place, second place (or null)
        ['Rahim Uddin', 'রহিম উদ্দিন', 58, ['Dhanmondi', 'Dhaka'], ['Gulshan', 'Dhaka']],
        ['Fatema Akter', 'ফাতেমা আক্তার', 55, ['Gulshan', 'Dhaka'], ['Uttara', 'Dhaka']],
        ['Tanvir Ahmed', 'তানভীর আহমেদ', 52, ['Uttara', 'Dhaka'], null],
        ['Nusrat Jahan', 'নুসরাত জাহান', 50, ['Mirpur', 'Dhaka'], null],
        ['Mehedi Hasan', 'মেহেদী হাসান', 47, ['Mohammadpur', 'Dhaka'], null],
        ['Sadia Islam', 'সাদিয়া ইসলাম', 46, ['Banani', 'Dhaka'], null],
        ['Imran Hossain', 'ইমরান হোসেন', 46, ['Savar', 'Dhaka'], ['Dhanmondi', 'Dhaka']],
        ['Rumana Khanam', 'রুমানা খানম', 40, ['Gazipur Sadar', 'Gazipur'], null],
        ['Arif Chowdhury', 'আরিফ চৌধুরী', 30, ['Narayanganj Sadar', 'Narayanganj'], null],
        ['Tasnim Sultana', 'তাসনিম সুলতানা', 47, [null, 'Chattogram'], [null, 'Cumilla']],
        ['Kamrul Hasan', 'কামরুল হাসান', 47, ['Sylhet Sadar', 'Sylhet'], null],
        ['Shirin Begum', 'শিরিন বেগম', 50, [null, 'Rajshahi'], null],
    ];

    private const GUESTS = [
        ['Jahid Karim', 'জাহিদ করিম', ['Dhanmondi', 'Dhaka']], ['Mitu Rani Das', 'মিতু রানী দাস', [null, 'Khulna']],
        ['Anisur Rahman', 'আনিসুর রহমান', ['Keraniganj', 'Dhaka']], ['Lamia Haque', 'লামিয়া হক', ['Gulshan', 'Dhaka']],
        ['Sohel Rana', 'সোহেল রানা', ['Rangpur Sadar', 'Rangpur']], ['Pinky Akter', 'পিংকি আক্তার', ['Mirpur', 'Dhaka']],
    ];

    /** [state, days ago placed] in the order they are built. */
    private const PLAN = [
        ['delivered', 44], ['delivered', 41], ['delivered', 38], ['delivered', 35], ['cancel_customer', 34], ['delivered', 32], ['delivered', 30],
        ['cancel_staff', 28], ['delivered', 27], ['delivered', 25], ['delivered', 22], ['cancel_customer', 20], ['delivered', 19], ['delivered', 16],
        ['returned', 15], ['delivered', 13], ['delivered', 11], ['returned', 10], ['delivered', 9], ['failed', 8], ['delivered', 7], ['cancel_customer', 6],
        ['delivered', 5], ['in_transit', 5], ['picked_up', 4], ['out', 4], ['failed', 4], ['in_transit', 4], ['cancel_staff', 3], ['out', 3],
        ['processing', 3], ['in_transit', 3], ['out', 2], ['processing', 2.2], ['processing', 2], ['confirmed', 2], ['confirmed', 1.5], ['confirmed', 1],
        ['review', 1.5], ['pending', 1.2], ['pending', 1], ['review', 0.8], ['pending', 0.5], ['review', 0.3], ['pending', 0.4],
    ];

    private const COURIERS = [['Steadfast', 'SF', 'https://steadfast.com.bd/t/'], ['Pathao', 'PT', 'https://pathao.com/track/'], ['RedX', 'RX', 'https://redx.com.bd/track/'], ['Paperfly', 'PF', 'https://paperfly.com.bd/t/']];

    private const CANCEL_REASONS = ['I ordered by mistake', 'Found a better price elsewhere', 'Need to change the delivery address', 'No longer needed', 'Delivery is taking too long for me'];

    /** @var list<array<string, mixed>> */
    private array $customers = [];

    /** @var list<array<string, mixed>> */
    private array $guests = [];

    /** @var list<array<string, mixed>> */
    private array $delivered = [];

    /** @var list<array<string, mixed>> */
    private array $placed = [];

    /** @var list<int> */
    private array $tokenIds = [];

    private Carbon $limit;

    private bool $skipOrders = false;

    /** @param  array<string, string>  $bearer  role => staff token */
    public function __construct(private DemoApi $api, private array $bearer, private \DateTimeImmutable $real, private Closure $log)
    {
        $this->limit = Carbon::instance($real)->subMinutes(10);
        mt_srand(20261130);
    }

    public function customers(): void
    {
        foreach (self::CUSTOMERS as $i => [$name, $bn, $join, $place, $second]) {
            // The first customer uses the number the login page offers as its demo number.
            $phone = $i === 0 ? '8801712345678' : '88017000000'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT);
            Carbon::setTestNow(Carbon::instance($this->real)->subDays($join)->setTime(10 + $i % 8, 20));
            $customer = Customer::query()->where('phone', $phone)->first()
                ?? Customer::create(['phone' => $phone, 'name' => $name, 'email' => $i % 3 === 0 ? Str::slug($name, '.').'@example.test' : null, 'locale' => $i % 4 === 3 ? 'bn' : 'en']);
            Carbon::setTestNow();

            $token = $customer->createToken('demo-seed');
            $this->tokenIds[] = $token->accessToken->id;
            $headers = ['Authorization' => 'Bearer '.$token->plainTextToken];

            $locations = [$this->loc(...$place)];
            if ($second !== null) {
                $locations[] = $this->loc(...$second);
            }
            if (! DB::table('customer_addresses')->where('customer_id', $customer->id)->exists()) {
                foreach ($locations as $k => $loc) {
                    $this->api->call('POST', '/addresses', [
                        'label' => $k === 0 ? 'home' : 'office', 'recipient_name' => $name, 'phone' => BdPhone::local($phone),
                        'division_id' => $loc['division'], 'district_id' => $loc['district'], 'upazila_id' => $loc['upazila'],
                        'address_line' => $k === 0 ? 'House '.(10 + $i).', Road '.(3 + $i % 9).', '.$loc['name'] : 'Level '.(2 + $i % 5).', Plot '.(20 + $i).', '.$loc['name'],
                        'landmark' => $k === 0 ? 'Near the central mosque' : 'Opposite the bank', 'is_default' => $k === 0,
                    ], $headers);
                }
            }
            $this->customers[] = ['model' => $customer, 'headers' => $headers, 'name' => $name, 'bn' => $bn, 'phone' => $phone, 'locs' => $locations, 'join' => $join, 'index' => $i];
        }

        foreach (self::GUESTS as $i => [$name, $bn, $place]) {
            $this->guests[] = [
                'headers' => ['X-Guest-Token' => str_pad('demo-guest-'.$i, 40, '0')], 'name' => $name, 'bn' => $bn, 'phone' => '88017000001'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT),
                'locs' => [$this->loc(...$place)], 'guest' => true, 'index' => $i,
            ];
        }
        ($this->log)(count($this->customers).' customers, '.count($this->guests).' guest profiles');
    }

    public function orders(): void
    {
        if (DB::table('orders')->where('customer_phone', 'like', '880170000%')->exists()) {
            $this->skipOrders = true;
            ($this->log)('demo orders already exist; skipping orders and after-sales');

            return;
        }

        $pool = $this->pool();
        $deliveredIndex = 0;
        foreach (self::PLAN as $n => [$state, $daysAgo]) {
            $placedAt = Carbon::instance($this->real)->subDays((int) floor($daysAgo))->subHours((int) round(($daysAgo - floor($daysAgo)) * 24))->setTime(9 + ($n * 7) % 13, ($n * 11) % 60);
            if ($daysAgo < 1) {
                $placedAt = Carbon::instance($this->real)->subMinutes((int) ($daysAgo * 1440));
            }
            $guestDelivered = $state === 'delivered' && in_array($deliveredIndex, [2, 6, 9], true);
            $actor = ($guestDelivered || (! in_array($state, ['delivered', 'cancel_customer']) && $n % 5 === 3))
                ? $this->guests[$n % count($this->guests)]
                : $this->customerFor($n, $daysAgo);
            if ($state === 'cancel_customer' && ($actor['guest'] ?? false)) {
                $actor = $this->customerFor($n, $daysAgo);
            }

            $ctx = $this->placeOrder($actor, $this->pick($pool, $state, $n), $placedAt, $n);
            $ctx['state'] = $state;
            $this->drive($ctx, $state, $n);
            if ($state === 'delivered') {
                $ctx['delivered_index'] = $deliveredIndex++;
                $this->delivered[] = $ctx;
            }
            $this->placed[] = $ctx;
        }
        Carbon::setTestNow();
        ($this->log)(count($this->placed).' orders placed');
    }

    public function afterSales(): void
    {
        if ($this->skipOrders) {
            return;
        }
        $d = $this->delivered;
        $isCustomer = fn (array $c) => ! ($c['actor']['guest'] ?? false);

        // Returns: one in every state.
        $returns = [15 => 'requested', 14 => 'approved', 13 => 'received', 10 => 'refunded', 12 => 'rejected'];
        foreach ($returns as $idx => $target) {
            $ctx = $d[$idx];
            if (! $isCustomer($ctx)) {
                throw new RuntimeException("delivered order {$idx} is a guest order");
            }
            $this->returnFlow($ctx, $target);
        }

        // Reviews on delivered items.
        $texts = [
            [5, 'Excellent, exactly as described', 'Original product, well packed and it arrived a day early. Very happy.', 'একদম বর্ণনার মতো, আসল পণ্য'],
            [4, 'Good value', 'Works fine and the price is good. Delivery took two days.', 'দাম ভালো, ডেলিভারি দুই দিনে'],
            [5, 'Love it', 'Quality is better than I expected. Would buy again from Vivacom Shop.', 'প্রত্যাশার চেয়ে ভালো মান'],
            [3, 'Okay for the price', 'Product is fine but the box was a little dented.', 'পণ্য ঠিক আছে, বক্সটা একটু দুমড়ানো ছিল'],
            [4, 'Fast delivery', 'The courier called before arriving. Product matches the photos.', 'কুরিয়ার আগে ফোন করেছে, পণ্য ছবির মতোই'],
            [5, 'Highly recommended', 'Genuine with warranty card. Support answered my questions quickly.', 'ওয়ারেন্টি কার্ডসহ আসল পণ্য'],
            [4, 'Nice quality', 'Fits well and feels premium.', 'ফিটিং ভালো, প্রিমিয়াম মনে হয়'],
            [5, 'Perfect gift', 'Bought it as an Eid gift and it was loved.', 'ঈদের উপহার হিসেবে কিনেছিলাম, সবার পছন্দ হয়েছে'],
            [3, 'Average', 'Battery life is shorter than advertised, otherwise fine.', 'ব্যাটারি বিজ্ঞাপনের চেয়ে কম চলে'],
            [4, 'Satisfied', 'Good packaging and fair price.', 'প্যাকেজিং ভালো, দামও ন্যায্য'],
            [5, 'Worth every taka', 'Sound and build quality are great for this price.', 'এই দামে সাউন্ড ও বিল্ড কোয়ালিটি দারুণ'],
        ];
        $reviewIdx = [0, 1, 3, 4, 5, 7, 8, 9, 11, 14, 15];
        $reviewIds = [];
        foreach ($reviewIdx as $k => $idx) {
            $ctx = $d[$idx];
            if (! $isCustomer($ctx) || in_array($idx, [10, 12, 13], true)) {
                continue;
            }
            foreach (array_slice($ctx['items'], 0, $k % 3 === 0 ? 2 : 1) as $j => $itemId) {
                [$rating, $title, $body, $bn] = $texts[($k + $j) % count($texts)];
                $this->at($ctx['delivered_at']->copy()->addDays(2)->addHours($k));
                $review = $this->api->data('POST', "/order-items/{$itemId}/review", ['rating' => $rating, 'title' => $title, 'body' => $body.' '.$bn], $ctx['actor']['headers']);
                $reviewIds[] = $review['id'];
            }
        }
        // Moderation: all but the last two are approved; the first approved one gets a seller reply.
        $pending = array_splice($reviewIds, -2);
        foreach ($reviewIds as $k => $id) {
            $this->at(Carbon::instance($this->real)->subHours(10 + $k));
            $this->api->call('POST', "/admin/reviews/{$id}/approve", [], $this->staff('product-manager'));
        }
        if ($reviewIds !== []) {
            $this->api->call('POST', "/admin/reviews/{$reviewIds[0]}/reply", [
                'reply_en' => 'Thank you for your kind words! We are glad you are happy with it.', 'reply_bn' => 'আপনার সুন্দর মন্তব্যের জন্য ধন্যবাদ! পণ্যটি আপনার পছন্দ হয়েছে জেনে ভালো লাগল।',
            ], $this->staff('product-manager'));
        }
        ($this->log)(count($reviewIds).' approved reviews, '.count($pending).' pending');

        $this->tickets($d);
    }

    public function blocks(): void
    {
        $super = $this->staff('super-admin');
        $blocked = $this->customers[11]['model'];
        $this->api->try('POST', "/admin/customers/{$blocked->public_id}/block", ['reason' => 'Repeated fake orders and refused deliveries (demo)'], $super);
        $this->api->try('POST', '/admin/blocked-phones', ['phone' => '8801700000199', 'reason' => 'Fake orders reported by the courier (demo)'], $super);
    }

    public function cleanup(): void
    {
        if ($this->tokenIds !== []) {
            DB::table('personal_access_tokens')->whereIn('id', $this->tokenIds)->delete();
        }
        Carbon::setTestNow();
    }

    // ---------------------------------------------------------------- orders

    /** @return array{upazila: int, district: int, division: int, name: string} */
    private function loc(?string $upazila, string $district): array
    {
        $row = DB::table('upazilas')->join('districts', 'districts.id', '=', 'upazilas.district_id')
            ->where('districts.name_en', $district)->where('upazilas.is_active', true)
            ->when($upazila !== null, fn ($q) => $q->where('upazilas.name_en', $upazila))
            ->orderBy('upazilas.id')->first(['upazilas.id as u', 'upazilas.name_en as n', 'districts.id as d', 'districts.division_id as v']);
        if ($row === null) {
            throw new RuntimeException("Geo data has no upazila {$upazila} in {$district}. Run the geo seeder.");
        }

        return ['upazila' => (int) $row->u, 'district' => (int) $row->d, 'division' => (int) $row->v, 'name' => $row->n];
    }

    /** @return array<string, mixed> */
    private function customerFor(int $n, float|int $daysAgo): array
    {
        for ($k = 0; $k < 40; $k++) {
            $c = $this->customers[($n * 5 + 3 + $k) % 11];
            if ($c['join'] > $daysAgo + 0.5) {
                return $c;
            }
        }
        throw new RuntimeException('no customer old enough');
    }

    /** @return list<array{id: int, taka: int, slug: string}> */
    private function pool(): array
    {
        return DB::table('product_variants as v')->join('products as p', 'p.id', '=', 'v.product_id')->join('inventories as i', 'i.variant_id', '=', 'v.id')
            ->where('p.status', 'active')->whereNull('p.deleted_at')->where('v.is_default', 1)
            ->whereRaw('i.on_hand - i.reserved > 12')->where('p.created_at', '<', Carbon::instance($this->real)->subDays(12))
            ->orderBy('v.id')->get(['v.id', 'v.selling_price', 'p.slug'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'taka' => (int) explode('.', (string) $r->selling_price)[0], 'slug' => $r->slug])->all();
    }

    /**
     * @param  list<array{id: int, taka: int, slug: string}>  $pool
     * @return array<int, int> variant id => quantity
     */
    private function pick(array $pool, string $state, int $n): array
    {
        $cheap = array_values(array_filter($pool, fn ($p) => $p['taka'] < 3500));
        $mid = array_values(array_filter($pool, fn ($p) => $p['taka'] >= 3500 && $p['taka'] < 9000));
        $big = array_values(array_filter($pool, fn ($p) => $p['taka'] >= 11000 && $p['taka'] <= 70000));

        $lines = [];
        if ($state === 'review') {
            $lines[$big[($n * 3) % count($big)]['id']] = 1;

            return $lines;
        }
        if ($state === 'pending') {
            $lines[$mid[($n * 7) % count($mid)]['id']] = 1;
            $lines[$cheap[($n * 5) % count($cheap)]['id']] = 1 + $n % 2;

            return $lines;
        }
        $count = [1, 1, 2, 1, 2, 3, 1, 2][$n % 8];
        $sum = 0;
        for ($k = 0; $k < $count; $k++) {
            $source = match (($n + $k) % 3) {
                0 => $big, 1 => $mid, default => $cheap,
            };
            $p = $source[($n * 7 + $k * 13) % count($source)];
            if ($sum + $p['taka'] > 70000 || isset($lines[$p['id']])) {
                continue;
            }
            $lines[$p['id']] = $p['taka'] < 1500 ? 1 + ($n + $k) % 3 : 1;
            $sum += $p['taka'] * $lines[$p['id']];
        }
        if ($lines === []) {
            $lines[$mid[$n % count($mid)]['id']] = 1;
        }

        return $lines;
    }

    /** @return array<string, mixed> */
    private function placeOrder(array $actor, array $lines, Carbon $placedAt, int $n): array
    {
        $this->clock = $placedAt->copy();
        $this->at($this->clock);
        $headers = $actor['headers'];
        $loc = $actor['locs'][$n % count($actor['locs'])];

        foreach ($lines as $variantId => $qty) {
            $this->api->call('POST', '/cart/items', ['variant_id' => $variantId, 'quantity' => $qty], $headers);
        }
        $cart = $this->api->data('GET', '/cart', [], $headers);
        $subtotal = (int) ($cart['subtotal']['amount'] ?? 0);
        $coupon = match (true) {
            $n % 6 === 1 && $subtotal >= 150000 && ! ($actor['guest'] ?? false) => 'WELCOME200',
            $n % 9 === 4 && $subtotal >= 300000 => 'EID10',
            $n % 11 === 5 && $subtotal >= 250000 => 'FREESHIP',
            $n % 8 === 2 && $subtotal >= 500000 => 'SMART15',
            default => null,
        };
        if ($coupon !== null) {
            [$status] = $this->api->try('POST', '/cart/coupon', ['code' => $coupon], $headers);
            if ($status >= 400) {
                $coupon = null;
            }
        }

        $quote = $this->api->data('POST', '/checkout/calculate', ['upazila_id' => $loc['upazila'], 'payment_method' => 'cod'], $headers);
        $placed = $this->api->data('POST', '/checkout/place-order', [
            'customer' => ['name' => $actor['name'], 'phone' => BdPhone::local($actor['phone']), 'email' => null],
            'address' => [
                'upazila_id' => $loc['upazila'], 'address_line' => 'House '.(10 + $n % 40).', Road '.(2 + $n % 12).', '.$loc['name'],
                'landmark' => $n % 3 === 0 ? 'Call before coming' : null, 'recipient_name' => $actor['name'], 'phone' => BdPhone::local($actor['phone']),
            ],
            'payment_method' => 'cod', 'expected_total' => ['amount' => $quote['grand_total']['amount'], 'currency' => 'BDT'],
            'note' => $n % 4 === 0 ? 'Please deliver after 5 pm' : null, 'channel' => $n % 3 === 0 ? 'android' : 'web',
        ], $headers);

        $order = $placed['order'];

        return ['id' => $order['id'], 'number' => $order['order_number'] ?? $order['number'] ?? '', 'actor' => $actor, 'placed_at' => $placedAt, 'coupon' => $coupon, 'items' => []];
    }

    private ?Carbon $clock = null;

    private function at(Carbon $time): void
    {
        Carbon::setTestNow($time->greaterThan($this->limit) ? $this->limit->copy() : $time->copy());
    }

    /** Moves the order's own clock forward by a random number of minutes and sets the application clock to it. */
    private function tick(int $minMinutes, int $maxMinutes): Carbon
    {
        $this->clock = $this->clock->copy()->addMinutes(mt_rand($minMinutes, $maxMinutes));
        $this->at($this->clock);

        return Carbon::now();
    }

    /** @return array<string, string> */
    private function staff(string $role): array
    {
        return ['Authorization' => 'Bearer '.$this->bearer[$role]];
    }

    private function drive(array &$ctx, string $state, int $n): void
    {
        $id = $ctx['id'];
        $order = $this->staff('order-manager');
        $delivery = $this->staff('delivery-manager');

        if (in_array($state, ['pending', 'review'], true)) {
            return;
        }
        if ($state === 'cancel_customer') {
            if ($n % 2 === 1) {
                $this->tick(60, 240);
                $this->api->call('POST', "/admin/orders/{$id}/confirm", [], $order);
            }
            $this->tick(180, 900);
            $this->api->call('POST', "/orders/{$id}/cancel", ['reason' => self::CANCEL_REASONS[$n % count(self::CANCEL_REASONS)]], $ctx['actor']['headers']);

            return;
        }
        if ($state === 'cancel_staff') {
            $this->tick(60, 240);
            $this->api->call('POST', "/admin/orders/{$id}/confirm", [], $order);
            $this->tick(300, 1200);
            $this->api->call('POST', "/admin/orders/{$id}/cancel", ['reason' => $n % 2 ? 'Customer did not answer the confirmation call' : 'Item turned out to be unavailable at the warehouse'], $order);

            return;
        }

        $this->tick(40, 240);
        $this->api->call('POST', "/admin/orders/{$id}/confirm", [], $order);
        if ($state === 'confirmed') {
            return;
        }
        $this->tick(300, 900);
        $this->api->call('POST', "/admin/orders/{$id}/process", [], $order);
        if ($state === 'processing') {
            return;
        }

        $courier = self::COURIERS[$n % count(self::COURIERS)];
        $consignment = $courier[1].str_pad((string) (48000 + $n * 137), 8, '0', STR_PAD_LEFT);
        $this->tick(120, 400);
        $shipment = $this->api->data('POST', "/admin/orders/{$id}/shipments", [
            'courier_name' => $courier[0], 'consignment_id' => $consignment, 'tracking_url' => $courier[2].$consignment, 'note' => 'Parcel packed and handed over',
        ], $delivery)['id'];
        $move = function (string $action, int $min, int $max, ?string $note = null) use ($shipment, $delivery): void {
            $this->tick($min, $max);
            $this->api->call('POST', "/admin/shipments/{$shipment}/{$action}", $note === null ? [] : ['note' => $note], $delivery);
        };

        $move('picked-up', 60, 240);
        if ($state === 'picked_up') {
            return;
        }
        $move('in-transit', 600, 1500);
        if ($state === 'in_transit') {
            return;
        }
        $move('out-for-delivery', 600, 1800);
        if ($state === 'out') {
            return;
        }
        if ($state === 'delivered') {
            $move('delivered', 120, 480, 'Delivered and cash collected');
            $ctx['delivered_at'] = Carbon::now();
            $ctx['items'] = $this->itemIds($id);

            return;
        }
        $move('delivery-failed', 120, 360, 'Customer not reachable, three attempts');
        if ($state === 'returned') {
            $move('returned', 1500, 3000, 'Parcel back at the warehouse');
        }
    }

    /** @return list<int> */
    private function itemIds(string $orderId): array
    {
        $data = $this->api->data('GET', "/admin/orders/{$orderId}", [], $this->staff('order-manager'));

        return array_map(fn ($i) => (int) $i['id'], $data['items'] ?? []);
    }

    // ---------------------------------------------------------------- after-sales

    private function returnFlow(array $ctx, string $target): void
    {
        $id = $ctx['id'];
        $headers = $ctx['actor']['headers'];
        $this->clock = $ctx['delivered_at']->copy();
        $this->tick(1200, 1500);
        $item = $ctx['items'][0];
        $reason = ['damaged', 'defective', 'not_as_described', 'wrong_item'][$this->returnCount++ % 4];
        $return = $this->api->data('POST', "/orders/{$id}/returns", [
            'items' => [['order_item_id' => $item, 'quantity' => 1, 'reason_code' => $reason, 'note' => 'The product has a problem, please see the photos']],
            'refund_method' => 'bkash', 'refund_account_number' => BdPhone::local($ctx['actor']['phone']),
        ], $headers);
        $rid = $return['id'];
        $staff = $this->staff('order-manager');
        if ($target === 'requested') {
            return;
        }
        if ($target === 'rejected') {
            $this->tick(120, 300);
            $this->api->call('POST', "/admin/returns/{$rid}/reject", ['reason' => 'The item shows signs of use, so it is outside our return policy'], $staff);

            return;
        }
        $this->tick(120, 300);
        $this->api->call('POST', "/admin/returns/{$rid}/approve", [], $staff);
        if ($target === 'approved') {
            return;
        }
        $this->tick(1500, 3000);
        $this->api->call('POST', "/admin/returns/{$rid}/receive", [
            'items' => array_map(fn ($ri) => ['id' => $ri['id'], 'resellable_quantity' => $reason === 'damaged' ? 0 : $ri['quantity'], 'damaged_quantity' => $reason === 'damaged' ? $ri['quantity'] : 0], $return['items']),
            'note' => 'Checked at the warehouse',
        ], $staff);
        if ($target === 'received') {
            return;
        }
        $this->tick(300, 900);
        $this->api->call('POST', "/admin/returns/{$rid}/refund", ['method' => 'bkash', 'reference' => 'BKH'.strtoupper(substr(md5($rid), 0, 9)), 'note' => 'Refunded to the customer bKash number'], $this->staff('accounts-manager'));
    }

    private int $returnCount = 0;

    /** @param  list<array<string, mixed>>  $d */
    private function tickets(array $d): void
    {
        $support = $this->staff('customer-support');
        $real = Carbon::instance($this->real);
        $create = function (array $actor, Carbon $at, array $body) {
            $this->at($at);
            $headers = $actor['headers'];
            $body += ($actor['guest'] ?? false) ? ['name' => $actor['name'], 'phone' => BdPhone::local($actor['phone'])] : [];

            return $this->api->data('POST', '/support/tickets', $body, $headers);
        };

        $guest = $this->guests[2];
        $c = $this->customers;

        // 1. A guest asking about a parcel: open, unanswered.
        $create($guest, $real->copy()->subHours(5), ['subject' => 'Where is my parcel?', 'category' => 'delivery', 'message' => 'I ordered three days ago and nobody has called me yet. Can you tell me the status?']);
        // 2. A customer with a payment question: open.
        $create($c[2], $real->copy()->subHours(20), ['subject' => 'Can I pay by bKash instead of cash?', 'category' => 'payment', 'message' => 'I would like to pay online for my next order. Is bKash available at checkout?']);
        // 3. Pending customer: staff answered and is waiting for details. Has an internal note.
        $t = $create($c[0], $real->copy()->subDays(2), ['subject' => 'Is this phone the global version?', 'category' => 'product', 'message' => 'Does the Samsung Galaxy A15 you sell come with official Bangladesh warranty and the global firmware?']);
        $this->at($real->copy()->subDays(2)->addHours(3));
        $this->api->call('POST', "/admin/support/tickets/{$t['id']}/reply", ['body' => 'Yes, it carries the official Samsung Bangladesh warranty. Could you tell us which colour you prefer so we can check stock?'], $support);
        $this->api->call('POST', "/admin/support/tickets/{$t['id']}/note", ['body' => 'Checked with the distributor: stock is available in both colours.'], $support);
        $this->api->call('PATCH', "/admin/support/tickets/{$t['id']}", ['status' => 'pending_customer', 'priority' => 'normal'], $support);
        // 4. A guest return question: answered and resolved.
        $t = $create($this->guests[4], $real->copy()->subDays(6), ['subject' => 'How do I return a damaged item?', 'category' => 'return', 'message' => 'The box was damaged when the courier gave it to me. What should I do?']);
        $this->at($real->copy()->subDays(6)->addHours(2));
        $this->api->call('POST', "/admin/support/tickets/{$t['id']}/reply", ['body' => 'We are sorry about that. Please send us a photo and we will arrange a pickup within two days.'], $support);
        $this->at($real->copy()->subDays(5));
        $this->api->call('PATCH', "/admin/support/tickets/{$t['id']}", ['status' => 'resolved'], $support);
        // 5. A customer ticket about a delivered order, with a back-and-forth, resolved.
        $order = $d[8];
        $t = $create($order['actor'], $order['delivered_at']->copy()->addDays(1), ['subject' => 'Missing warranty card', 'category' => 'order', 'message' => 'My parcel arrived but I cannot find the warranty card.', 'order_public_id' => $order['id']]);
        $this->at($order['delivered_at']->copy()->addDays(1)->addHours(4));
        $this->api->call('POST', "/admin/support/tickets/{$t['id']}/reply", ['body' => 'The warranty is registered against your phone number, so the invoice is enough. We have also sent a copy by SMS.'], $support);
        $this->at($order['delivered_at']->copy()->addDays(2));
        $this->api->call('POST', "/support/tickets/{$t['id']}/messages", ['message' => 'Thank you, that works.'], $order['actor']['headers']);
        $this->at($order['delivered_at']->copy()->addDays(2)->addHours(2));
        $this->api->call('PATCH', "/admin/support/tickets/{$t['id']}", ['status' => 'resolved'], $support);
        // 6. Another open ticket from a customer.
        $create($c[5], $real->copy()->subDays(1), ['subject' => 'Change delivery address', 'category' => 'delivery', 'message' => 'I need the parcel delivered to my office in Banani instead of home. Is it possible before dispatch?']);
        Carbon::setTestNow();
        ($this->log)('6 support tickets');
    }
}
