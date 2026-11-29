<?php

namespace App\Platform\Sms;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/** SSL Wireless single-SMS JSON API: POST {base_url}/api/v3/send-sms. status SUCCESS is a send; timeouts and 5xx retry. */
final class SslWirelessGateway implements SmsGateway
{
    public const DEFAULT_BASE_URL = 'https://smsplus.sslwireless.com';

    public function __construct(private string $apiToken, private string $sid, private string $baseUrl = '') {}

    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        if ($this->apiToken === '' || $this->sid === '') {
            return SmsResult::failed('ssl_wireless', 'SSL Wireless needs an API token and a sender ID (SID).');
        }

        $url = rtrim($this->baseUrl !== '' ? $this->baseUrl : self::DEFAULT_BASE_URL, '/').'/api/v3/send-sms';
        $reference = (string) Str::uuid();

        try {
            $response = Http::acceptJson()->asJson()->timeout(15)->post($url, [
                'api_token' => $this->apiToken,
                'sid' => $this->sid,
                'msisdn' => $phone,
                'sms' => $message,
                'csms_id' => $reference,
            ]);
        } catch (ConnectionException $e) {
            return SmsResult::failed('ssl_wireless', 'Could not reach SSL Wireless: '.$this->scrub($e->getMessage()), true);
        } catch (Throwable $e) {
            return SmsResult::failed('ssl_wireless', $this->scrub($e->getMessage()));
        }

        if ($response->serverError()) {
            return SmsResult::failed('ssl_wireless', 'SSL Wireless error (HTTP '.$response->status().').', true);
        }

        if ($response->successful() && strtoupper((string) $response->json('status', '')) === 'SUCCESS') {
            $ref = $response->json('smsinfo.0.reference_id') ?? $response->json('smsinfo.0.csms_id') ?? $reference;

            return SmsResult::sent('ssl_wireless', is_scalar($ref) ? (string) $ref : $reference);
        }

        $error = $response->json('error_message') ?? $response->json('smsinfo.0.status_message') ?? $response->json('message');

        return SmsResult::failed('ssl_wireless', is_string($error) && $error !== '' ? $this->scrub($error) : 'SSL Wireless rejected the message (HTTP '.$response->status().').');
    }

    private function scrub(string $text): string
    {
        return $this->apiToken === '' ? $text : str_replace($this->apiToken, '[key]', $text);
    }
}
