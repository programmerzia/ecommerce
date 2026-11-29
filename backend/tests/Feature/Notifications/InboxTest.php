<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Identity\Models\Customer;
use App\Modules\Notifications\Database\Seeders\NotificationTemplatesSeeder;
use App\Modules\Notifications\Models\CustomerNotification;
use App\Modules\Orders\Events\OrderPlaced;
use Illuminate\Support\Facades\DB;

beforeEach(fn () => $this->seed(NotificationTemplatesSeeder::class));

function placedFor(?int $customerId): array
{
    [$id, $publicId] = bareOrder();
    $o = DB::table('orders')->find($id);
    DB::table('orders')->where('id', $id)->update(['customer_id' => $customerId]);

    return [new OrderPlaced($id, $publicId, $o->order_number, $o->status, 'cod', 10000, $customerId, $o->customer_phone), $publicId];
}

function inboxRow(int $customerId, array $o = []): CustomerNotification
{
    return CustomerNotification::create($o + [
        'customer_id' => $customerId, 'type' => 'order.placed', 'title_en' => 'T', 'title_bn' => 'শিরোনাম', 'body_en' => 'B', 'body_bn' => 'বি',
        'dedupe_key' => 'k:'.uniqid(),
    ]);
}

it('writes one inbox row for a customer order, once, with both languages', function () {
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'C']);
    [$event, $publicId] = placedFor($customer->id);

    event($event);
    event($event);

    $row = CustomerNotification::sole();
    expect($row->customer_id)->toBe($customer->id)->and($row->order_public_id)->toBe($publicId)->and($row->type)->toBe('order.placed')
        ->and($row->title_en)->toBe('Order received')->and($row->title_bn)->toBe('অর্ডার পেয়েছি')
        ->and($row->body_en)->toContain('We received your order')->and($row->body_bn)->toContain('পেয়েছি')->and($row->read_at)->toBeNull();
});

it('writes no inbox row for a guest order', function () {
    [$event] = placedFor(null);
    event($event);

    expect(CustomerNotification::count())->toBe(0);
});

describe('inbox endpoints', function () {
    it('lists newest first, paginates, filters unread and reports unread_count', function () {
        $me = actingAsCustomer();
        $other = Customer::create(['phone' => '8801799999999', 'name' => 'O']);
        $a = inboxRow($me->id);
        $b = inboxRow($me->id, ['read_at' => now()]);
        inboxRow($other->id);

        $this->getJson('/api/v1/notifications')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $b->public_id)->assertJsonPath('meta.unread_count', 1)->assertJsonPath('meta.total', 2);
        $this->getJson('/api/v1/notifications?unread=1')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $a->public_id);
        $this->getJson('/api/v1/notifications?per_page=1')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 2);
    });

    it('marks one read, all read, and never touches another customer', function () {
        $me = actingAsCustomer();
        $other = Customer::create(['phone' => '8801799999999', 'name' => 'O']);
        $mine = inboxRow($me->id);
        inboxRow($me->id);
        $theirs = inboxRow($other->id);

        $this->postJson("/api/v1/notifications/{$theirs->public_id}/read")->assertNotFound();
        $this->postJson("/api/v1/notifications/{$mine->public_id}/read")->assertOk()->assertJsonPath('data.read_at', fn ($v) => $v !== null);
        $this->postJson('/api/v1/notifications/read-all')->assertOk()->assertJsonPath('data.updated', 1);

        expect(CustomerNotification::where('customer_id', $me->id)->whereNull('read_at')->count())->toBe(0)
            ->and($theirs->refresh()->read_at)->toBeNull();
    });

    it('needs a signed-in customer', function () {
        $this->getJson('/api/v1/notifications')->assertUnauthorized();
        $this->postJson('/api/v1/notifications/read-all')->assertUnauthorized();
    });
});

it('prunes messages older than 90 days', function () {
    $c = Customer::create(['phone' => '8801711223344', 'name' => 'C']);
    $old = inboxRow($c->id);
    $old->forceFill(['created_at' => now()->subDays(91)])->save();
    inboxRow($c->id);

    $this->artisan('notifications:prune-inbox')->assertSuccessful();

    expect(CustomerNotification::count())->toBe(1);
});
