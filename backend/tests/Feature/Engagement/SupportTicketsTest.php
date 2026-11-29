<?php

require_once __DIR__.'/EngagementHelpers.php';

use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Identity\Models\Customer;
use App\Modules\Notifications\Contracts\Notify;
use App\Modules\Notifications\Database\Seeders\NotificationTemplatesSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('media');
    Storage::fake('documents');
});

function ticketBody(array $over = []): array
{
    return $over + ['subject' => 'Where is my parcel?', 'category' => 'delivery', 'message' => 'It has been five days already.'];
}

function guestBody(array $over = []): array
{
    return ticketBody($over + ['name' => 'Guest Gina', 'phone' => '01811223344']);
}

it('lets a guest open a ticket and read it back with the number and phone', function () {
    $response = $this->postJson('/api/v1/support/tickets', guestBody())->assertCreated()
        ->assertJsonPath('data.status', 'open')->assertJsonPath('data.category.code', 'delivery')->assertJsonPath('data.category.bn', 'ডেলিভারি');
    $number = $response->json('data.ticket_number');
    expect($number)->toMatch('/^TKT-[A-Z2-9]{8}$/')->and($response->json('data.messages'))->toHaveCount(1);

    $this->getJson("/api/v1/support/tickets/lookup?number={$number}&phone=01811223344")->assertOk()->assertJsonPath('data.ticket_number', $number);
    $this->getJson('/api/v1/support/tickets/lookup?number='.strtolower($number).'&phone=8801811223344')->assertOk();
    $this->getJson("/api/v1/support/tickets/lookup?number={$number}&phone=01911223344")->assertNotFound();
    $this->getJson('/api/v1/support/tickets/lookup?number=TKT-NOPE0000&phone=01811223344')->assertNotFound();
    $this->getJson('/api/v1/support/tickets/lookup?number=')->assertStatus(422);
});

it('requires name and phone from a guest, and refuses guest attachments', function () {
    $this->postJson('/api/v1/support/tickets', ticketBody())->assertStatus(422)->assertJsonValidationErrors(['name', 'phone']);
    $this->postJson('/api/v1/support/tickets', guestBody(['phone' => '12345']))->assertStatus(422)->assertJsonValidationErrors('phone');
    $this->postJson('/api/v1/support/tickets', guestBody(['attachments' => [str_repeat('A', 26)]]))->assertStatus(422)->assertJsonValidationErrors('attachments');
    $this->postJson('/api/v1/support/tickets', guestBody(['category' => 'weird']))->assertStatus(422)->assertJsonValidationErrors('category');
});

it('throttles ticket creation', function () {
    config(['engagement.ticket_limit_per_minute' => 2]);
    $this->postJson('/api/v1/support/tickets', guestBody())->assertCreated();
    $this->postJson('/api/v1/support/tickets', guestBody())->assertCreated();
    $this->postJson('/api/v1/support/tickets', guestBody())->assertStatus(429);
});

it('lets a signed-in customer open a ticket with an attachment and an order of their own', function () {
    [$productId] = reviewProduct();
    $customer = actingAsCustomer(['name' => 'Rahim Uddin']);
    $orderPublicId = DB::table('orders')->where('id', bareOrder('completed')[0])->value('public_id');
    DB::table('orders')->where('public_id', $orderPublicId)->update(['customer_id' => $customer->id]);

    $response = $this->postJson('/api/v1/support/tickets', ticketBody(['category' => 'order', 'order_public_id' => $orderPublicId, 'attachments' => [uploadImage('support')]]))
        ->assertCreated()->assertJsonPath('data.order.id', $orderPublicId);
    expect($response->json('data.messages.0.attachments'))->toHaveCount(1);
    expect(SupportTicket::first())->customer_id->toBe($customer->id)->name->toBe('Rahim Uddin')->phone->toBe($customer->phone);
});

it('refuses an order that belongs to someone else', function () {
    reviewProduct();
    $orderPublicId = DB::table('orders')->where('id', bareOrder('completed')[0])->value('public_id');   // phone 8801711000000

    $this->postJson('/api/v1/support/tickets', guestBody(['order_public_id' => $orderPublicId]))->assertStatus(422)->assertJsonValidationErrors('order_public_id');
    actingAsCustomer();
    $this->postJson('/api/v1/support/tickets', ticketBody(['order_public_id' => $orderPublicId]))->assertStatus(422)->assertJsonValidationErrors('order_public_id');
    // A guest who gives the phone the order was placed with can attach it.
    auth('customer')->forgetUser();
    $this->postJson('/api/v1/support/tickets', guestBody(['phone' => '01711000000', 'order_public_id' => $orderPublicId]))->assertCreated();
});

it('shows a customer only their own tickets, hides internal notes and lets them reply and close', function () {
    $customer = actingAsCustomer(['name' => 'Rahim']);
    $id = $this->postJson('/api/v1/support/tickets', ticketBody())->assertCreated()->json('data.id');

    $this->getJson('/api/v1/support/tickets')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 1);
    $this->getJson("/api/v1/support/tickets/{$id}")->assertOk()->assertJsonCount(1, 'data.messages');

    $staff = actingAsStaff('customer-support');
    $this->postJson("/api/v1/admin/support/tickets/{$id}/note", ['body' => 'Looks like a courier issue'])->assertCreated();
    $this->postJson("/api/v1/admin/support/tickets/{$id}/reply", ['body' => 'We are checking with the courier.'])->assertCreated();

    $this->actingAs($customer, 'customer');
    $detail = $this->getJson("/api/v1/support/tickets/{$id}")->assertOk()->assertJsonPath('data.status', 'pending_customer');
    expect(collect($detail->json('data.messages'))->pluck('body')->all())->toBe(['It has been five days already.', 'We are checking with the courier.'])
        ->and($detail->json('data.messages.1.from'))->toBe('support')->and(array_keys($detail->json('data.messages.1')))->not->toContain('author_id');

    $this->postJson("/api/v1/support/tickets/{$id}/messages", ['message' => 'Thanks, any update?'])->assertCreated()->assertJsonPath('data.status', 'open');
    $this->postJson("/api/v1/support/tickets/{$id}/messages", ['message' => ''])->assertStatus(422);

    $this->postJson("/api/v1/support/tickets/{$id}/close")->assertOk()->assertJsonPath('data.status', 'closed');
    $this->postJson("/api/v1/support/tickets/{$id}/close")->assertOk();
    $this->postJson("/api/v1/support/tickets/{$id}/messages", ['message' => 'Hello again'])->assertStatus(422)->assertJsonPath('code', 'TICKET_CLOSED');
});

it('keeps one customer out of another\'s ticket', function () {
    actingAsCustomer(['phone' => '8801711000010']);
    $id = $this->postJson('/api/v1/support/tickets', ticketBody())->json('data.id');

    $this->actingAs(Customer::create(['phone' => '8801711000011', 'name' => 'Other']), 'customer');
    $this->getJson("/api/v1/support/tickets/{$id}")->assertNotFound();
    $this->postJson("/api/v1/support/tickets/{$id}/messages", ['message' => 'sneaky'])->assertNotFound();
    $this->postJson("/api/v1/support/tickets/{$id}/close")->assertNotFound();
    $this->getJson('/api/v1/support/tickets')->assertJsonCount(0, 'data');
});

it('requires sign-in for the customer ticket routes', function () {
    $this->getJson('/api/v1/support/tickets')->assertUnauthorized();
    $this->postJson('/api/v1/support/tickets/01ARZ3NDEKTSV4RRFFQ69G5FAV/messages', ['message' => 'x'])->assertUnauthorized();
});

describe('admin', function () {
    it('lists with filters and status counts, and shows the detail with internal notes', function () {
        $this->postJson('/api/v1/support/tickets', guestBody(['category' => 'payment', 'subject' => 'bKash charged twice']))->assertCreated();
        $this->postJson('/api/v1/support/tickets', guestBody(['phone' => '01822334455', 'name' => 'Other Person']))->assertCreated();
        $staff = actingAsStaff('customer-support');

        $this->getJson('/api/v1/admin/support/tickets')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('meta.counts.open', 2)->assertJsonPath('meta.counts.closed', 0);
        $this->getJson('/api/v1/admin/support/tickets?category=payment')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/support/tickets?q=bKash')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/support/tickets?q=01822334455')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/support/tickets?q=8801822334455')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/support/tickets?assignee=none')->assertJsonCount(2, 'data');
        $this->getJson("/api/v1/admin/support/tickets?assignee={$staff->id}")->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/support/tickets?status=resolved')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/support/tickets?status=bogus')->assertStatus(422);

        $id = $this->getJson('/api/v1/admin/support/tickets?category=payment')->json('data.0.id');
        $this->postJson("/api/v1/admin/support/tickets/{$id}/note", ['body' => 'Check bKash dashboard'])->assertCreated();
        $detail = $this->getJson("/api/v1/admin/support/tickets/{$id}")->assertOk()->assertJsonPath('data.customer.is_guest', true)->assertJsonPath('data.customer.phone', '8801811223344');
        expect($detail->json('data.messages'))->toHaveCount(2)->and($detail->json('data.messages.1.is_internal'))->toBeTrue()
            ->and($detail->json('data.messages.1.author_name'))->toBe('Test Staff');
    });

    it('replies, tells the customer by SMS and moves the ticket to pending_customer', function () {
        $this->seed(NotificationTemplatesSeeder::class);
        $id = $this->postJson('/api/v1/support/tickets', guestBody())->json('data.id');
        actingAsStaff('customer-support');

        $this->postJson("/api/v1/admin/support/tickets/{$id}/reply", ['body' => 'Your parcel is on its way.'])->assertCreated()
            ->assertJsonPath('data.status', 'pending_customer');

        $log = DB::table('notification_logs')->where('event', 'support_reply')->first();
        expect($log)->not->toBeNull()->and($log->recipient)->toBe('8801811223344')->and($log->body)->toContain(SupportTicket::first()->ticket_number);
        expect(DB::table('audit_logs')->where('action', 'support.replied')->count())->toBe(1);
    });

    it('does not tell the customer about an internal note, and survives a failing notifier', function () {
        $id = $this->postJson('/api/v1/support/tickets', guestBody())->json('data.id');
        actingAsStaff('customer-support');

        $this->postJson("/api/v1/admin/support/tickets/{$id}/note", ['body' => 'internal only'])->assertCreated()->assertJsonPath('data.status', 'open');
        expect(DB::table('notification_logs')->count())->toBe(0);

        $this->mock(Notify::class)->shouldReceive('send')->andThrow(new RuntimeException('sms down'));
        $this->postJson("/api/v1/admin/support/tickets/{$id}/reply", ['body' => 'Reply anyway'])->assertCreated()->assertJsonPath('data.status', 'pending_customer');
    });

    it('assigns, changes status and priority, and refuses to reply to a closed ticket', function () {
        $id = $this->postJson('/api/v1/support/tickets', guestBody())->json('data.id');
        $staff = actingAsStaff('customer-support');

        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['assigned_to' => $staff->id, 'priority' => 'high'])->assertOk()
            ->assertJsonPath('data.assigned_to.name', 'Test Staff')->assertJsonPath('data.priority', 'high');
        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['status' => 'resolved'])->assertOk()->assertJsonPath('data.status', 'resolved');
        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['status' => 'closed'])->assertOk()->assertJsonPath('data.status', 'closed');
        expect(SupportTicket::first()->closed_at)->not->toBeNull();

        $this->postJson("/api/v1/admin/support/tickets/{$id}/reply", ['body' => 'too late'])->assertStatus(422)->assertJsonPath('code', 'TICKET_CLOSED');
        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['status' => 'open', 'assigned_to' => null])->assertOk()->assertJsonPath('data.assigned_to', null);
        expect(SupportTicket::first()->closed_at)->toBeNull();

        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['assigned_to' => 99999])->assertStatus(422)->assertJsonValidationErrors('assigned_to');
        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['priority' => 'meh'])->assertStatus(422);
    });

    it('checks permissions', function () {
        $id = $this->postJson('/api/v1/support/tickets', guestBody())->json('data.id');

        actingAsStaff('product-manager');
        $this->getJson('/api/v1/admin/support/tickets')->assertForbidden();
        $this->getJson("/api/v1/admin/support/tickets/{$id}")->assertForbidden();

        $viewer = actingAsStaff(null);
        $viewer->givePermissionTo('support.view');
        $this->getJson('/api/v1/admin/support/tickets')->assertOk();
        $this->getJson("/api/v1/admin/support/tickets/{$id}")->assertOk();
        $this->postJson("/api/v1/admin/support/tickets/{$id}/reply", ['body' => 'hi there'])->assertForbidden();
        $this->postJson("/api/v1/admin/support/tickets/{$id}/note", ['body' => 'hi there'])->assertForbidden();
        $this->patchJson("/api/v1/admin/support/tickets/{$id}", ['priority' => 'low'])->assertForbidden();
    });
});
