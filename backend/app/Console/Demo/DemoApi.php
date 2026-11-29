<?php

namespace App\Console\Demo;

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Calls the application's own HTTP endpoints in-process (the same kernel, middleware, FormRequests and Actions a real
 * request goes through), so every demo order, shipment and refund is built by the code the owner will click through.
 * Each call comes from a fresh private address so the per-visitor rate limits never trip.
 */
final class DemoApi
{
    private int $calls = 0;

    /** @return array<string, mixed> the decoded JSON body */
    public function call(string $method, string $uri, array $data = [], array $headers = []): array
    {
        $response = $this->send($method, $uri, $data, $headers);
        $body = json_decode((string) $response->getContent(), true) ?? [];

        if ($response->getStatusCode() >= 400) {
            $detail = $body['message'] ?? $response->getContent();
            $errors = isset($body['errors']) ? ' '.json_encode($body['errors'], JSON_UNESCAPED_UNICODE) : '';

            throw new RuntimeException("{$method} {$uri} failed with {$response->getStatusCode()} ".(is_string($detail) ? $detail : json_encode($detail)).$errors);
        }

        return $body;
    }

    /** @return mixed the `data` member of a successful call */
    public function data(string $method, string $uri, array $data = [], array $headers = []): mixed
    {
        return $this->call($method, $uri, $data, $headers)['data'] ?? null;
    }

    /** Like call() but returns [status, body] instead of throwing, for steps that may legitimately be refused. */
    public function try(string $method, string $uri, array $data = [], array $headers = []): array
    {
        $response = $this->send($method, $uri, $data, $headers);

        return [$response->getStatusCode(), json_decode((string) $response->getContent(), true) ?? []];
    }

    private function send(string $method, string $uri, array $data, array $headers): Response
    {
        $this->calls++;
        app('auth')->forgetGuards();

        $server = [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'REMOTE_ADDR' => '10.'.(($this->calls >> 16) & 255).'.'.(($this->calls >> 8) & 255).'.'.($this->calls & 255),
        ];
        foreach ($headers as $name => $value) {
            $server['HTTP_'.strtoupper(str_replace('-', '_', $name))] = $value;
        }
        if (strtoupper($method) !== 'GET' && ! isset($headers['Idempotency-Key'])) {
            $server['HTTP_IDEMPOTENCY_KEY'] = (string) Str::uuid();
        }

        $isGet = strtoupper($method) === 'GET';
        $request = Request::create('/api/v1'.$uri, $method, $isGet ? $data : [], [], [], $server, $isGet ? null : json_encode($data));

        return app(Kernel::class)->handle($request);
    }
}
