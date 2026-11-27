<?php

/*
| One separate PHP process of PlaceOrderConcurrencyTest (CHK-04). Boots the application against the test
| database (the environment comes from the test), waits until the shared start time so that every worker hits
| MySQL at once, then sends one real HTTP request through the HTTP kernel (all middleware: throttle,
| idempotent, validation) and prints {"status": ..., "body": ...}.
|
|   php tests/Support/checkout-worker.php '{"start_at": 1764240000.5, "uri": "/api/v1/checkout/place-order",
|                                           "headers": {"X-Guest-Token": "...", "Idempotency-Key": "..."}, "body": {...}}'
*/

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

$base = dirname(__DIR__, 2);
require $base.'/vendor/autoload.php';
$app = require $base.'/bootstrap/app.php';
$kernel = $app->make(Kernel::class);
$kernel->bootstrap();

$job = json_decode($argv[1], true, flags: JSON_THROW_ON_ERROR);
DB::connection()->getPdo();   // connect before the start line

$server = ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'];
foreach ($job['headers'] as $name => $value) {
    $server['HTTP_'.strtoupper(str_replace('-', '_', $name))] = $value;
}
$request = Request::create($job['uri'], 'POST', [], [], [], $server, json_encode($job['body']));

while (microtime(true) < $job['start_at']) {
    usleep(200);
}

$response = $kernel->handle($request);
echo json_encode(['status' => $response->getStatusCode(), 'body' => json_decode($response->getContent(), true)]);
$kernel->terminate($request, $response);
