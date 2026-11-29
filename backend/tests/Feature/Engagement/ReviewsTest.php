<?php

require_once __DIR__.'/EngagementHelpers.php';

use App\Modules\Engagement\Models\ProductReview;
use App\Modules\Identity\Models\Customer;
use App\Platform\Settings\Settings;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;

beforeEach(function () {
    Storage::fake('media');
    Storage::fake('documents');
});

/** Product + a customer with a delivered line. Returns [customer, itemId, productId, slug]. */
function reviewSetup(string $name = 'Rahim Uddin', string $slug = 'review-phone'): array
{
    [$productId, $slug] = reviewProduct($slug);
    $customer = actingAsCustomer(['name' => $name, 'phone' => '8801711000'.random_int(100, 999)]);

    return [$customer, orderLineFor($customer, $productId), $productId, $slug];
}

function postReview(int $itemId, array $body = []): TestResponse
{
    return test()->postJson("/api/v1/order-items/{$itemId}/review", $body + ['rating' => 5, 'title' => 'Great', 'body' => 'Works well and arrived fast.']);
}

it('lists the delivered lines not yet reviewed', function () {
    [$customer, $itemId] = reviewSetup();
    orderLineFor($customer, (int) DB::table('products')->value('id'), 'processing');   // not delivered: not listed

    $this->getJson('/api/v1/reviews/eligible')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.order_item_id', $itemId)->assertJsonPath('data.0.product.slug', 'review-phone');

    postReview($itemId)->assertCreated();
    $this->getJson('/api/v1/reviews/eligible')->assertOk()->assertJsonCount(0, 'data');
});

it('creates a pending review that is not public and does not move the rating', function () {
    [, $itemId, $productId, $slug] = reviewSetup();

    postReview($itemId)->assertCreated()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.verified_purchase', true);

    $this->getJson("/api/v1/products/{$slug}/reviews")->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('meta.rating_count', 0);
    expect(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(0);
});

it('approves straight away when reviews_auto_approve is on, and updates the product rating', function () {
    [, $itemId, $productId] = reviewSetup();
    Settings::set('reviews_auto_approve', true);

    postReview($itemId, ['rating' => 4])->assertCreated()->assertJsonPath('data.status', 'approved');

    $row = DB::table('products')->where('id', $productId)->first();
    expect((float) $row->rating_avg)->toBe(4.0)->and($row->rating_count)->toBe(1);
});

it('refuses a line that is not delivered, not the customer\'s, or unknown', function () {
    [$productId] = reviewProduct();
    $me = actingAsCustomer(['name' => 'Me', 'phone' => '8801711000001']);
    $other = DB::table('customers')->insertGetId(['public_id' => (string) Str::ulid(), 'phone' => '8801711000002', 'created_at' => now(), 'updated_at' => now()]);
    $otherModel = Customer::find($other);

    $undelivered = orderLineFor($me, $productId, 'processing');
    $notMine = orderLineFor($otherModel, $productId);

    foreach ([$undelivered, $notMine, 999999] as $id) {
        postReview($id)->assertStatus(422)->assertJsonPath('code', 'REVIEW_NOT_ELIGIBLE');
    }
});

it('allows one review per order line', function () {
    [, $itemId] = reviewSetup();
    postReview($itemId)->assertCreated();
    postReview($itemId)->assertStatus(409)->assertJsonPath('code', 'REVIEW_ALREADY_EXISTS');
});

it('validates the review body', function () {
    [, $itemId] = reviewSetup();
    postReview($itemId, ['rating' => 6])->assertStatus(422)->assertJsonValidationErrors('rating');
    postReview($itemId, ['body' => ''])->assertStatus(422)->assertJsonValidationErrors('body');
    postReview($itemId, ['image_ids' => array_fill(0, 6, str_repeat('A', 26))])->assertStatus(422)->assertJsonValidationErrors('image_ids');
});

it('requires a signed-in customer', function () {
    $this->postJson('/api/v1/order-items/1/review', ['rating' => 5, 'body' => 'x y z'])->assertUnauthorized();
    $this->getJson('/api/v1/reviews/eligible')->assertUnauthorized();
});

it('attaches the customer\'s own review images and rejects anyone else\'s', function () {
    [$customer, $itemId] = reviewSetup();
    $id = uploadImage('review');

    $response = postReview($itemId, ['image_ids' => [$id]])->assertCreated();
    expect($response->json('data.images'))->toHaveCount(1)->and($response->json('data.images.0.url'))->toBeString();
    expect(DB::table('uploads')->where('public_id', $id)->value('attached_at'))->not->toBeNull();

    // The same upload cannot be reused on another review.
    [$productId] = [(int) DB::table('products')->value('id')];
    $second = orderLineFor($customer, $productId);
    postReview($second, ['image_ids' => [$id]])->assertStatus(422)->assertJsonValidationErrors('images');
});

it('shows approved reviews publicly with a masked name, verified flag, breakdown and filters', function () {
    [, $itemId, , $slug] = reviewSetup('Rahim Uddin');
    $id = postReview($itemId, ['rating' => 5])->assertCreated()->json('data.id');
    $staff = actingAsStaff('admin');
    $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertOk();

    // A second reviewer with 2 stars and a single-word name.
    $second = Customer::create(['phone' => '8801711000777', 'name' => 'Karim']);
    $line = orderLineFor($second, (int) DB::table('products')->where('slug', $slug)->value('id'));
    $this->actingAs($second, 'customer');
    $id2 = postReview($line, ['rating' => 2])->assertCreated()->json('data.id');
    $this->actingAs($staff, 'staff');
    $this->postJson("/api/v1/admin/reviews/{$id2}/approve")->assertOk();

    $list = $this->getJson("/api/v1/products/{$slug}/reviews")->assertOk();
    $list->assertJsonPath('meta.rating_count', 2)->assertJsonPath('meta.average', 3.5)
        ->assertJsonPath('meta.breakdown.5', 1)->assertJsonPath('meta.breakdown.2', 1)->assertJsonPath('meta.breakdown.4', 0)
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('data.0.reviewer', 'Karim')->assertJsonPath('data.1.reviewer', 'Rahim U.')->assertJsonPath('data.0.verified_purchase', true);
    expect(array_keys($list->json('data.0')))->not->toContain('status', 'customer_id', 'phone');

    $this->getJson("/api/v1/products/{$slug}/reviews?sort=highest")->assertJsonPath('data.0.rating', 5);
    $this->getJson("/api/v1/products/{$slug}/reviews?sort=lowest")->assertJsonPath('data.0.rating', 2);
    $this->getJson("/api/v1/products/{$slug}/reviews?rating=2")->assertJsonCount(1, 'data');
    $this->getJson("/api/v1/products/{$slug}/reviews?sort=bogus")->assertStatus(422);
    $this->getJson('/api/v1/products/unknown/reviews')->assertNotFound();
});

it('sends an edited approved review back to pending and recomputes the rating', function () {
    [, $itemId, $productId, $slug] = reviewSetup();
    $id = postReview($itemId, ['rating' => 5])->json('data.id');
    $staff = actingAsStaff('admin');
    $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertOk();
    expect(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(1);

    $this->actingAs(Customer::first(), 'customer');
    $this->putJson("/api/v1/reviews/{$id}", ['rating' => 3, 'body' => 'Changed my mind about it.'])
        ->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.rating', 3);

    expect(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(0);
    $this->getJson("/api/v1/products/{$slug}/reviews")->assertJsonCount(0, 'data');
});

it('keeps an edited review approved under auto-approve, with the new stars', function () {
    [, $itemId, $productId] = reviewSetup();
    Settings::set('reviews_auto_approve', true);
    $id = postReview($itemId, ['rating' => 5])->json('data.id');

    $this->putJson("/api/v1/reviews/{$id}", ['rating' => 1, 'body' => 'Not so good after a week.'])->assertOk()->assertJsonPath('data.status', 'approved');
    expect((float) DB::table('products')->where('id', $productId)->value('rating_avg'))->toBe(1.0);
});

it('lets only the owner edit or delete, and deleting recomputes the rating', function () {
    [$customer, $itemId, $productId] = reviewSetup();
    Settings::set('reviews_auto_approve', true);
    $id = postReview($itemId)->json('data.id');

    $intruder = Customer::create(['phone' => '8801799999999', 'name' => 'Other']);
    $this->actingAs($intruder, 'customer');
    $this->putJson("/api/v1/reviews/{$id}", ['rating' => 1, 'body' => 'hijack attempt'])->assertNotFound();
    $this->deleteJson("/api/v1/reviews/{$id}")->assertNotFound();

    $this->actingAs($customer, 'customer');
    $this->deleteJson("/api/v1/reviews/{$id}")->assertOk();
    expect(ProductReview::count())->toBe(0)->and(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(0);
});

it('deletes review images from storage with the review', function () {
    [, $itemId] = reviewSetup();
    $id = postReview($itemId, ['image_ids' => [uploadImage()]])->json('data.id');
    $path = DB::table('review_images')->value('path');
    Storage::disk('media')->assertExists($path);

    $this->deleteJson("/api/v1/reviews/{$id}")->assertOk();
    Storage::disk('media')->assertMissing($path);
    expect(DB::table('review_images')->count())->toBe(0);
});

it('lists the customer\'s own reviews with their status', function () {
    [, $itemId] = reviewSetup();
    postReview($itemId)->assertCreated();
    $this->getJson('/api/v1/reviews')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.status', 'pending')->assertJsonPath('data.0.product.slug', 'review-phone');
});

describe('admin moderation', function () {
    function pendingReview(): string
    {
        [, $itemId] = reviewSetup();
        $id = postReview($itemId)->assertCreated()->json('data.id');
        actingAsStaff('admin');

        return $id;
    }

    it('lists with filters, product names and status counts', function () {
        $id = pendingReview();

        $this->getJson('/api/v1/admin/reviews')->assertOk()->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.product.slug', 'review-phone')
            ->assertJsonPath('data.0.customer.name', 'Rahim Uddin')->assertJsonPath('meta.counts.pending', 1)->assertJsonPath('meta.counts.approved', 0);
        $this->getJson('/api/v1/admin/reviews?status=approved')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/reviews?rating=5&q=arrived')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/reviews?q=zzzz')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/reviews?product=999')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/reviews?status=weird')->assertStatus(422);
    });

    it('approves, rejects and hides, keeping the product rating in step', function () {
        $id = pendingReview();
        $productId = (int) DB::table('products')->value('id');

        $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertOk()->assertJsonPath('data.status', 'approved')->assertJsonPath('data.moderated_by.name', 'Test Staff');
        expect(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(1);

        $this->postJson("/api/v1/admin/reviews/{$id}/hide")->assertOk()->assertJsonPath('data.status', 'hidden');
        expect(DB::table('products')->where('id', $productId)->value('rating_count'))->toBe(0);

        $this->postJson("/api/v1/admin/reviews/{$id}/reject")->assertOk()->assertJsonPath('data.status', 'rejected');
        expect(DB::table('audit_logs')->where('action', 'like', 'review.%')->count())->toBe(3);
    });

    it('stores a seller reply that shows publicly on an approved review', function () {
        $id = pendingReview();
        $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertOk();
        $this->postJson("/api/v1/admin/reviews/{$id}/reply", [])->assertStatus(422);
        $this->postJson("/api/v1/admin/reviews/{$id}/reply", ['reply_en' => 'Thank you!', 'reply_bn' => 'ধন্যবাদ!'])->assertOk()->assertJsonPath('data.reply.body_bn', 'ধন্যবাদ!');

        $this->getJson('/api/v1/products/review-phone/reviews')->assertJsonPath('data.0.reply.body_en', 'Thank you!');
    });

    it('moderates in bulk', function () {
        $id = pendingReview();
        $this->postJson('/api/v1/admin/reviews/bulk', ['ids' => [$id], 'action' => 'approve'])->assertOk()->assertJsonPath('data.updated', 1);
        expect(ProductReview::first()->status->value)->toBe('approved');
        $this->postJson('/api/v1/admin/reviews/bulk', ['ids' => [], 'action' => 'approve'])->assertStatus(422);
        $this->postJson('/api/v1/admin/reviews/bulk', ['ids' => [$id], 'action' => 'nuke'])->assertStatus(422);
    });

    it('checks permissions: view lists, moderate changes, customers are refused', function () {
        $id = pendingReview();
        $this->seed();
        // support role: no review permissions at all.
        actingAsStaff('customer-support');
        $this->getJson('/api/v1/admin/reviews')->assertForbidden();
        $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertForbidden();

        $viewer = actingAsStaff(null);
        $viewer->givePermissionTo('reviews.view');
        $this->getJson('/api/v1/admin/reviews')->assertOk();
        $this->postJson("/api/v1/admin/reviews/{$id}/approve")->assertForbidden();
        $this->postJson('/api/v1/admin/reviews/bulk', ['ids' => [$id], 'action' => 'approve'])->assertForbidden();
        $this->postJson("/api/v1/admin/reviews/{$id}/reply", ['reply_en' => 'x y'])->assertForbidden();
    });
});
