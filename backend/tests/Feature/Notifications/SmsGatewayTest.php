<?php

use App\Modules\Notifications\Jobs\SendNotificationJob;
use App\Modules\Notifications\Models\NotificationLog;
use App\Platform\Sms\SendSmsJob;
use App\Platform\Sms\SmsGateway;
use App\Platform\Sms\SmsManager;
use App\Platform\Sms\SmsSetting;
use App\Platform\Support\BdPhone;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;

const SECRET = 'sk-live-very-secret-key';

function saveSms(array $o = []): void
{
    SmsSetting::query()->updateOrCreate(['id' => 1], $o + [
        'driver' => 'onecodesoft', 'base_url' => 'https://sms.example.com', 'sender_id' => 'SHOP', 'sid' => '',
        'api_token' => Crypt::encryptString(SECRET), 'sending_enabled' => true, 'daily_limit' => 0,
    ]);
}

function okResponse(string $ref = 'm-1'): array
{
    return ['status' => 'success', 'data' => ['results' => [['status' => 'sent', 'message_id' => $ref]]]];
}

function logRow(array $o = []): NotificationLog
{
    return NotificationLog::create($o + ['channel' => 'sms', 'event' => 'order.placed', 'recipient' => '8801711223344', 'locale' => 'en', 'body' => 'Hello', 'status' => 'queued']);
}

it('normalises phones in one place, accepting Bangla digits', function () {
    expect(BdPhone::normalize('০১৭১১২২৩৩৪৪'))->toBe('8801711223344')
        ->and(BdPhone::normalize('+880 1711-223344'))->toBe('8801711223344')
        ->and(BdPhone::normalize('12345'))->toBeNull();
});

describe('OneCodeSoft driver', function () {
    it('sends the documented request and stores the provider reference', function () {
        saveSms();
        Http::fake(['sms.example.com/*' => Http::response(okResponse('abc-9'))]);

        $r = app(SmsGateway::class)->send('8801711223344', 'Hi');

        expect($r->sent)->toBeTrue()->and($r->providerRef)->toBe('abc-9')->and($r->driver)->toBe('onecodesoft');
        Http::assertSent(fn ($req) => $req->url() === 'https://sms.example.com/v3/send-sms'
            && $req->hasHeader('Authorization', 'Bearer '.SECRET)
            && $req->data() === ['number' => '8801711223344', 'message' => 'Hi', 'senderid' => 'SHOP']);
    });

    it('omits a blank senderid and strips a pasted /v3', function () {
        saveSms(['sender_id' => '', 'base_url' => 'https://sms.example.com/v3/']);
        Http::fake(['*' => Http::response(okResponse())]);

        app(SmsGateway::class)->send('8801711223344', 'Hi');

        Http::assertSent(fn ($req) => $req->url() === 'https://sms.example.com/v3/send-sms' && ! array_key_exists('senderid', $req->data()));
    });

    it('does not retry a provider rejection and never leaks the key', function () {
        saveSms();
        Http::fake(['*' => Http::response(['status' => 'error', 'message' => 'Invalid key '.SECRET], 200)]);

        $r = app(SmsGateway::class)->send('8801711223344', 'Hi');

        expect($r->sent)->toBeFalse()->and($r->retryable)->toBeFalse()->and($r->error)->not->toContain(SECRET)->toContain('[key]');
    });

    it('retries a 5xx and a connection error', function () {
        saveSms();
        Http::fake(['*' => Http::response('boom', 503)]);
        expect(app(SmsGateway::class)->send('8801711223344', 'Hi')->retryable)->toBeTrue();

        Http::fake(['*' => fn () => throw new ConnectionException('timeout talking to '.SECRET)]);
        $r = app(SmsGateway::class)->send('8801711223344', 'Hi');
        expect($r->retryable)->toBeTrue()->and($r->error)->not->toContain(SECRET);
    });
});

it('sends through SSL Wireless and reads its reference', function () {
    saveSms(['driver' => 'ssl_wireless', 'base_url' => '', 'sid' => 'SID1']);
    Http::fake(['smsplus.sslwireless.com/*' => Http::response(['status' => 'SUCCESS', 'smsinfo' => [['reference_id' => 'ref-77']]])]);

    $r = app(SmsGateway::class)->send('8801711223344', 'Hi');

    expect($r->sent)->toBeTrue()->and($r->providerRef)->toBe('ref-77');
    Http::assertSent(fn ($req) => $req->url() === 'https://smsplus.sslwireless.com/api/v3/send-sms'
        && $req['api_token'] === SECRET && $req['sid'] === 'SID1' && $req['msisdn'] === '8801711223344' && $req['sms'] === 'Hi' && filled($req['csms_id']));
});

it('uses the env defaults until an admin saves settings, and the log driver sends nothing over HTTP', function () {
    Http::fake();
    expect(app(SmsGateway::class)->send('8801711223344', 'Hi')->driver)->toBe('log');
    Http::assertNothingSent();
});

describe('master switch and daily limit', function () {
    it('sends nothing when sending is switched off', function () {
        saveSms(['sending_enabled' => false]);
        Http::fake();

        $r = app(SmsGateway::class)->send('8801711223344', 'Hi', true);

        expect($r->sent)->toBeFalse()->and($r->error)->toContain('switched off');
        Http::assertNothingSent();
    });

    it('stops non-OTP messages at the daily limit but still sends OTP', function () {
        saveSms(['daily_limit' => 2]);
        Http::fake(['*' => Http::response(okResponse())]);
        Log::spy();
        $gateway = app(SmsGateway::class);

        expect($gateway->send('8801711223344', 'a')->sent)->toBeTrue()
            ->and($gateway->send('8801711223344', 'b')->sent)->toBeTrue()
            ->and(SmsManager::sentToday())->toBe(2);

        $blocked = $gateway->send('8801711223344', 'c');
        expect($blocked->sent)->toBeFalse()->and($blocked->retryable)->toBeFalse()->and($blocked->error)->toContain('Daily SMS limit of 2');
        Log::shouldHaveReceived('warning')->withArgs(fn ($m) => str_contains($m, 'daily limit'))->once();

        expect($gateway->send('8801711223344', 'otp', true)->sent)->toBeTrue();
    });
});

describe('jobs', function () {
    it('marks the log sent with the reference and driver', function () {
        saveSms();
        Http::fake(['*' => Http::response(okResponse('r-5'))]);
        $log = logRow();

        (new SendNotificationJob($log->id))->handle(app(SmsGateway::class));

        $log->refresh();
        expect($log->status)->toBe('sent')->and($log->provider_message_id)->toBe('r-5')->and($log->driver)->toBe('onecodesoft')->and($log->error)->toBeNull();
    });

    it('fails a rejection at once without retrying', function () {
        saveSms();
        Http::fake(['*' => Http::response(['status' => 'error', 'message' => 'No balance'], 200)]);
        $log = logRow();

        $job = new SendNotificationJob($log->id);
        $job->handle(app(SmsGateway::class));

        expect($log->refresh()->status)->toBe('failed')->and($log->error)->toBe('No balance');
        Http::assertSentCount(1);
    });

    it('releases a 5xx for retry while tries remain and fails on the last try', function () {
        saveSms();
        Http::fake(['*' => Http::response('down', 502)]);
        $log = logRow();

        $queueJob = Mockery::mock(Job::class);
        $queueJob->shouldReceive('attempts')->andReturn(1, 1, 3);
        $queueJob->shouldReceive('release')->once()->with(30);
        $job = new SendNotificationJob($log->id);
        $job->job = $queueJob;

        $job->handle(app(SmsGateway::class));
        expect($log->refresh()->status)->toBe('queued')->and($log->error)->toContain('502');

        $job->handle(app(SmsGateway::class));
        expect($log->refresh()->status)->toBe('failed');
    });

    it('lets the OTP job retry only retryable failures', function () {
        saveSms();
        Http::fake(['*' => Http::sequence()->push('down', 500)->push(['status' => 'error', 'message' => 'bad number'], 200)]);
        expect(fn () => (new SendSmsJob('8801711223344', 'code'))->handle(app(SmsGateway::class)))->toThrow(RuntimeException::class);

        (new SendSmsJob('8801711223344', 'code'))->handle(app(SmsGateway::class));

        expect((new SendSmsJob('x', 'y'))->tries)->toBe(3)->and((new SendSmsJob('x', 'y'))->backoff)->toBe([30, 120]);
    });
});

describe('admin SMS settings', function () {
    it('shows no token, saves, keeps a blank token and clears on request, auditing only token_changed', function () {
        actingAsStaff('admin');

        $this->putJson('/api/v1/admin/sms-settings', [
            'driver' => 'onecodesoft', 'base_url' => 'https://sms.example.com', 'sender_id' => 'SHOP', 'api_token' => SECRET, 'daily_limit' => 50,
        ])->assertOk()->assertJsonPath('data.has_token', true)->assertJsonPath('data.daily_limit', 50)->assertJsonMissingPath('data.api_token');

        expect(Crypt::decryptString(DB::table('sms_settings')->value('api_token')))->toBe(SECRET);

        $this->putJson('/api/v1/admin/sms-settings', ['api_token' => '', 'sending_enabled' => false])->assertOk();
        expect(Crypt::decryptString(DB::table('sms_settings')->value('api_token')))->toBe(SECRET);

        $body = $this->getJson('/api/v1/admin/sms-settings')->assertOk()->assertJsonPath('data.sending_enabled', false)->getContent();
        expect($body)->not->toContain(SECRET);

        $this->putJson('/api/v1/admin/sms-settings', ['clear_token' => true])->assertOk()->assertJsonPath('data.has_token', false);

        $audits = DB::table('audit_logs')->where('action', 'sms_settings.updated')->get();
        expect($audits)->toHaveCount(3)
            ->and(json_decode($audits[0]->new_values, true)['token_changed'])->toBeTrue()
            ->and(json_decode($audits[1]->new_values, true)['token_changed'])->toBeFalse();
        foreach (DB::table('audit_logs')->get() as $row) {
            expect(json_encode($row))->not->toContain(SECRET);
        }
    });

    it('validates: https only, base url for onecodesoft, known drivers', function () {
        actingAsStaff('admin');

        $this->putJson('/api/v1/admin/sms-settings', ['driver' => 'onecodesoft'])->assertStatus(422)->assertJsonValidationErrors('base_url', 'errors');
        $this->putJson('/api/v1/admin/sms-settings', ['driver' => 'onecodesoft', 'base_url' => 'http://sms.example.com'])->assertStatus(422);
        $this->putJson('/api/v1/admin/sms-settings', ['driver' => 'carrier-pigeon'])->assertStatus(422);
        $this->putJson('/api/v1/admin/sms-settings', ['daily_limit' => -1])->assertStatus(422);
    });

    it('sends a test message synchronously and reports the result', function () {
        actingAsStaff('admin');
        saveSms();
        Http::fake(['*' => Http::sequence()->push(okResponse('t-1'))->push(['status' => 'error', 'message' => 'Invalid number'], 200)]);

        $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '01711223344'])
            ->assertOk()->assertJsonPath('data.status', 'sent')->assertJsonPath('data.provider_ref', 't-1')->assertJsonPath('data.error', null);

        $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '01711223344', 'message' => 'x'])
            ->assertOk()->assertJsonPath('data.status', 'failed')->assertJsonPath('data.error', 'Invalid number');

        $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '123'])->assertStatus(422);
    });

    it('throttles the test endpoint to 10 per minute', function () {
        actingAsStaff('admin');
        Http::fake();
        foreach (range(1, 10) as $i) {
            $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '01711223344'])->assertOk();
        }
        $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '01711223344'])->assertStatus(429);
    });

    it('needs sms.configure', function () {
        $this->getJson('/api/v1/admin/sms-settings')->assertUnauthorized();

        actingAsStaff('order-manager');
        $this->getJson('/api/v1/admin/sms-settings')->assertForbidden();
        $this->putJson('/api/v1/admin/sms-settings', ['daily_limit' => 1])->assertForbidden();
        $this->postJson('/api/v1/admin/sms-settings/test', ['phone' => '01711223344'])->assertForbidden();
    });
});

describe('resend', function () {
    it('re-queues a failed row and refuses others', function () {
        actingAsStaff('admin');
        Queue::fake();
        $failed = logRow(['status' => 'failed', 'error' => 'boom']);
        $sent = logRow(['status' => 'sent', 'dedupe_key' => 'x']);

        $this->postJson("/api/v1/admin/notification-logs/{$failed->id}/resend")->assertOk()->assertJsonPath('data.status', 'queued')->assertJsonPath('data.error', null);
        Queue::assertPushed(SendNotificationJob::class, fn ($j) => $j->logId === $failed->id);
        expect(DB::table('audit_logs')->where('action', 'notification.resent')->count())->toBe(1);

        $this->postJson("/api/v1/admin/notification-logs/{$sent->id}/resend")->assertStatus(409)->assertJsonPath('code', 'NOTIFICATION_NOT_RESENDABLE');
    });

    it('needs notifications.manage', function () {
        actingAsStaff('inventory-manager');
        $failed = logRow(['status' => 'failed']);

        $this->postJson("/api/v1/admin/notification-logs/{$failed->id}/resend")->assertForbidden();
    });
});
