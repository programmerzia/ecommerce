<?php

require_once __DIR__.'/../Orders/OrderHelpers.php';

use App\Modules\Identity\Database\Seeders\RolesAndPermissionsSeeder;
use App\Modules\Identity\Models\Customer;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Database\Seeders\NotificationTemplatesSeeder;
use App\Modules\Notifications\Models\NotificationLog;
use App\Modules\Notifications\Models\NotificationTemplate;
use App\Modules\Notifications\Support\MoneyText;
use App\Modules\Notifications\Support\NotificationEvents;
use App\Modules\Notifications\Support\TemplateRenderer;
use App\Modules\Orders\Contracts\Actor;
use App\Modules\Orders\Contracts\OrderLifecycle;
use App\Modules\Orders\Contracts\OrderStatus;
use App\Modules\Orders\Events\OrderPlaced;
use App\Modules\Shipping\Events\ShipmentDelivered;
use App\Modules\Shipping\Events\ShipmentDispatched;
use App\Modules\Shipping\Events\ShipmentOutForDelivery;
use App\Modules\Shipping\Events\ShipmentReturned;
use App\Platform\Money\Money;
use App\Platform\Settings\Settings;
use App\Platform\Sms\SmsGateway;
use App\Platform\Sms\SmsResult;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

/** Records every send; set `$fail` to make it throw. */
class RecordingSmsGateway implements SmsGateway
{
    /** @var list<array{string, string}> */
    public array $sent = [];

    public ?Throwable $fail = null;

    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        if ($this->fail) {
            throw $this->fail;
        }
        $this->sent[] = [$phone, $message];

        return SmsResult::sent('recording', 'ref-1');
    }
}

beforeEach(function () {
    $this->seed(NotificationTemplatesSeeder::class);
    $this->sms = new RecordingSmsGateway;
    app()->instance(SmsGateway::class, $this->sms);
    Settings::set('store_name', 'Shobuj Shop');
});

function placedEventFor(int $id, string $publicId, ?int $customerId = null): OrderPlaced
{
    $o = DB::table('orders')->find($id);
    if ($customerId) {
        DB::table('orders')->where('id', $id)->update(['customer_id' => $customerId]);
    }

    return new OrderPlaced($id, $publicId, $o->order_number, $o->status, 'cod', 10000, $customerId, $o->customer_phone);
}

it('renders placeholders in both languages', function () {
    $body = ['en' => 'Hi {name}, order {order_number} {missing}!', 'bn' => 'হ্যালো {name}, অর্ডার {order_number}'];
    expect(TemplateRenderer::render($body['en'], ['name' => 'Rahim', 'order_number' => 'ORD-1']))->toBe('Hi Rahim, order ORD-1 !')
        ->and(TemplateRenderer::render($body['bn'], ['name' => 'রহিম', 'order_number' => 'ORD-1']))->toBe('হ্যালো রহিম, অর্ডার ORD-1')
        ->and(MoneyText::format(Money::fromPoisha(145000)))->toBe('Tk1,450')
        ->and(MoneyText::format(Money::fromPoisha(145050)))->toBe('Tk1,450.50');
});

it('keeps every default template short enough, and only uses allowed placeholders', function () {
    $vars = ['store' => str_repeat('S', 20), 'store_phone' => '', 'name' => 'Rahim Uddin', 'order_number' => 'ORD-20261127-AB12CD', 'total' => 'Tk12,450',
        'courier' => 'Pathao', 'tracking_number' => 'PT123456789', 'tracking_url' => 'https://track.example.com/t/PT123456789'];

    foreach (NotificationTemplatesSeeder::defaults() as $event => [$en, $bn]) {
        $allowed = NotificationEvents::allowed($event);
        expect(array_diff(TemplateRenderer::placeholdersIn($en), $allowed))->toBe([])
            ->and(array_diff(TemplateRenderer::placeholdersIn($bn), $allowed))->toBe([])
            ->and(mb_strlen(TemplateRenderer::render($en, $vars)))->toBeLessThanOrEqual(160, $event)
            ->and(preg_match('/^[\x20-\x7E]*$/', TemplateRenderer::render($en, $vars)))->toBe(1, $event)
            ->and(mb_strlen(TemplateRenderer::render($bn, $vars)))->toBeLessThanOrEqual(134, $event);
    }
});

it('uses Bangla for guests and the saved locale for customers', function () {
    $notify = app(Notify::class);
    $customer = Customer::create(['phone' => '8801711223344', 'name' => 'C', 'locale' => 'en']);

    $notify->send('order.placed', '8801700000001', ['order_number' => 'ORD-1', 'total' => 'Tk1', 'name' => 'G']);
    $notify->send('order.placed', '8801711223344', ['order_number' => 'ORD-2', 'total' => 'Tk1', 'name' => 'C'], $customer->id);

    expect($this->sms->sent[0][1])->toBe('Shobuj Shop: আপনার অর্ডার ORD-1 পেয়েছি (মোট Tk1)। শীঘ্রই নিশ্চিত করব। ধন্যবাদ!')
        ->and($this->sms->sent[1][1])->toBe('Shobuj Shop: We received your order ORD-2 (total Tk1). We will confirm it shortly. Thank you!')
        ->and(NotificationLog::pluck('locale')->all())->toBe(['bn', 'en']);
});

it('sends exactly one message and one log row for an order placed, and none when the event is replayed', function () {
    [$id, $publicId] = bareOrder();
    $event = placedEventFor($id, $publicId);

    event($event);
    event($event);
    event(placedEventFor($id, $publicId));

    $log = NotificationLog::sole();
    expect($this->sms->sent)->toHaveCount(1)
        ->and($log->status)->toBe('sent')->and($log->event)->toBe('order.placed')->and($log->channel)->toBe('sms')
        ->and($log->recipient)->toBe('8801711000000')->and($log->body)->toContain(DB::table('orders')->find($id)->order_number)
        ->and($log->body)->toContain('Shobuj Shop')->and($log->body)->toContain('Tk100')
        ->and($log->dedupe_key)->toBe("order.placed:order:{$id}:sms")
        ->and($log->sent_at)->not->toBeNull();
});

it('refuses a second row with the same dedupe key at the database', function () {
    $row = ['channel' => 'sms', 'event' => 'order.placed', 'recipient' => '8801711000000', 'locale' => 'bn', 'body' => 'x', 'status' => 'queued',
        'dedupe_key' => 'order.placed:order:1:sms', 'created_at' => now(), 'updated_at' => now()];
    DB::table('notification_logs')->insert($row);

    expect(fn () => DB::table('notification_logs')->insert($row))->toThrow(UniqueConstraintViolationException::class);
});

it('sends one message each for confirmed and cancelled through the real lifecycle, once', function () {
    [$id, $publicId] = bareOrder('pending_confirmation');
    $lifecycle = app(OrderLifecycle::class);

    $lifecycle->transition($publicId, OrderStatus::Confirmed, Actor::staff(1));
    $lifecycle->transition($publicId, OrderStatus::Cancelled, Actor::staff(1), 'x');

    expect(NotificationLog::orderBy('id')->pluck('event')->all())->toBe(['order.confirmed', 'order.cancelled'])
        ->and($this->sms->sent)->toHaveCount(2)
        ->and($this->sms->sent[0][1])->toContain('নিশ্চিত হয়েছে')
        ->and($this->sms->sent[1][1])->toContain('বাতিল');
});

it('marks the log failed with the error and does not throw into the order flow', function () {
    $this->sms->fail = new RuntimeException('provider down');
    [$id, $publicId] = bareOrder('pending_confirmation');

    app(OrderLifecycle::class)->transition($publicId, OrderStatus::Confirmed, Actor::staff(1));

    $log = NotificationLog::sole();
    expect(DB::table('orders')->find($id)->status)->toBe('confirmed')
        ->and($log->status)->toBe('failed')->and($log->error)->toBe('provider down')->and($log->sent_at)->toBeNull();
});

it('sends nothing for an inactive or missing template', function () {
    NotificationTemplate::where('event', 'order.placed')->update(['is_active' => false]);
    [$id, $publicId] = bareOrder();

    event(placedEventFor($id, $publicId));
    expect(app(Notify::class)->send('no.such.event', '8801711000000'))->toBe(0)
        ->and(NotificationLog::count())->toBe(0)->and($this->sms->sent)->toBe([]);
});

describe('admin endpoints', function () {
    it('lists templates for staff who can view them', function () {
        actingAsStaff('admin');

        $this->getJson('/api/v1/admin/notification-templates')->assertOk()
            ->assertJsonCount(8, 'data')
            ->assertJsonPath('data.0.channel', 'sms')
            ->assertJsonPath('data.0.placeholders.0', 'store');
    });

    it('edits a template, audits it and refuses unknown placeholders', function () {
        actingAsStaff('admin');
        $id = NotificationTemplate::where('event', 'order.confirmed')->value('id');

        $this->patchJson("/api/v1/admin/notification-templates/{$id}", ['body_en' => 'Order {order_number} ok', 'is_active' => false])
            ->assertOk()->assertJsonPath('data.body_en', 'Order {order_number} ok')->assertJsonPath('data.is_active', false);
        expect(DB::table('audit_logs')->where('action', 'notification_template.updated')->count())->toBe(1);

        $this->patchJson("/api/v1/admin/notification-templates/{$id}", ['body_bn' => 'অর্ডার {ordr_number}'])
            ->assertStatus(422)->assertJsonValidationErrors('body_bn', 'errors');
        $this->patchJson("/api/v1/admin/notification-templates/{$id}", ['body_en' => 'Track {tracking_url}'])->assertStatus(422);
    });

    it('lists and filters the delivery log', function () {
        actingAsStaff('admin');
        [$id, $publicId] = bareOrder();
        event(placedEventFor($id, $publicId));
        NotificationLog::create(['channel' => 'sms', 'event' => 'order.confirmed', 'recipient' => '8801799999999', 'locale' => 'bn', 'body' => 'b', 'status' => 'failed', 'error' => 'boom']);

        $this->getJson('/api/v1/admin/notification-logs')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.status', 'failed')->assertJsonPath('data.0.error', 'boom');
        $this->getJson('/api/v1/admin/notification-logs?status=sent')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.event', 'order.placed');
        $this->getJson('/api/v1/admin/notification-logs?status=bogus')->assertStatus(422);
    });

    it('enforces permissions', function () {
        $this->getJson('/api/v1/admin/notification-templates')->assertUnauthorized();

        actingAsStaff('inventory-manager');
        $id = NotificationTemplate::value('id');
        $this->getJson('/api/v1/admin/notification-templates')->assertForbidden();
        $this->getJson('/api/v1/admin/notification-logs')->assertForbidden();
        $this->patchJson("/api/v1/admin/notification-templates/{$id}", ['is_active' => false])->assertForbidden();
    });

    it('lets a view-only role read but not edit', function () {
        $this->seed(RolesAndPermissionsSeeder::class);
        Role::findByName('customer-support', 'staff')->givePermissionTo('notifications.view');
        actingAsStaff('customer-support');
        $id = NotificationTemplate::value('id');

        $this->getJson('/api/v1/admin/notification-logs')->assertOk();
        $this->patchJson("/api/v1/admin/notification-templates/{$id}", ['is_active' => false])->assertForbidden();
    });
});

it('sends shipment messages with the tracking link, once per shipment and event', function () {
    [$id] = bareOrder();
    $make = fn (string $class) => new $class($id, 'pub', 'ORD-1', 9, 'shp', 'pathao', 'Pathao', 'PT1', 'https://t.example.com/PT1', null, 'x', 0, 'staff', 1);

    event($make(ShipmentDispatched::class));
    event($make(ShipmentDispatched::class));
    event($make(ShipmentOutForDelivery::class));
    event($make(ShipmentDelivered::class));
    event($make(ShipmentReturned::class));

    expect(NotificationLog::orderBy('id')->pluck('event')->all())
        ->toBe(['shipment.dispatched', 'shipment.out_for_delivery', 'shipment.delivered', 'shipment.returned'])
        ->and($this->sms->sent)->toHaveCount(4)
        ->and($this->sms->sent[0][1])->toContain('Pathao')->toContain('https://t.example.com/PT1');
});
