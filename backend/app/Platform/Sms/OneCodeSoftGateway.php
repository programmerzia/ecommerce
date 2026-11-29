<?php

namespace App\Platform\Sms;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * OneCodeSoft Bulk SMS v3: POST {base_url}/v3/send-sms, Bearer key, JSON number, message and an optional senderid.
 * Business outcomes arrive as HTTP 200 with a body status, so the body decides. Only timeouts and 5xx are retryable;
 * a provider rejection never is (a retry could be charged twice). The key never reaches a result message.
 */
final class OneCodeSoftGateway implements SmsGateway
{
    public function __construct(private string $apiKey, private string $senderId, private string $baseUrl) {}

    public function send(string $phone, string $message, bool $otp = false): SmsResult
    {
        if ($this->apiKey === '' || trim($this->baseUrl) === '') {
            return SmsResult::failed('onecodesoft', 'OneCodeSoft needs an API key and a base URL.');
        }

        $base = rtrim(trim($this->baseUrl), '/');
        if (str_ends_with($base, '/v3')) {
            $base = substr($base, 0, -3);
        }

        $payload = ['number' => $phone, 'message' => $message];
        if ($this->senderId !== '') {
            $payload['senderid'] = $this->senderId; // omitted when blank so the provider picks an approved sender
        }

        try {
            $response = Http::withToken($this->apiKey)->acceptJson()->asJson()->timeout(15)->post($base.'/v3/send-sms', $payload);
        } catch (ConnectionException $e) {
            return SmsResult::failed('onecodesoft', 'Could not reach OneCodeSoft: '.$this->scrub($e->getMessage()), true);
        } catch (Throwable $e) {
            return SmsResult::failed('onecodesoft', $this->scrub($e->getMessage()));
        }

        if ($response->serverError()) {
            return SmsResult::failed('onecodesoft', 'OneCodeSoft error (HTTP '.$response->status().').', true);
        }

        $status = strtolower((string) $response->json('status', ''));
        $recipient = strtolower((string) $response->json('data.results.0.status', ''));
        if ($response->successful() && $status === 'success' && $recipient === 'sent') {
            $ref = $response->json('data.results.0.message_id');

            return SmsResult::sent('onecodesoft', is_scalar($ref) && (string) $ref !== '' ? (string) $ref : null);
        }

        if ($response->status() === 401) {
            return SmsResult::failed('onecodesoft', 'OneCodeSoft rejected the API key (HTTP 401).');
        }

        $error = $response->json('message');
        if (is_string($error) && $error !== '') {
            return SmsResult::failed('onecodesoft', $this->scrub($error));
        }
        if ($status === 'success' && $recipient !== '') {
            return SmsResult::failed('onecodesoft', 'OneCodeSoft did not send the message (recipient status: '.$recipient.').');
        }

        return SmsResult::failed('onecodesoft', 'OneCodeSoft rejected the message (HTTP '.$response->status().').');
    }

    private function scrub(string $text): string
    {
        return $this->apiKey === '' ? $text : str_replace($this->apiKey, '[key]', $text);
    }
}
