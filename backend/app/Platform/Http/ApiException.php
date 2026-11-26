<?php

namespace App\Platform\Http;

use RuntimeException;

/**
 * A business-rule failure that should reach the client as a structured error.
 *
 * Throw this from Actions; never build error JSON by hand in a controller.
 * `$errorCode` is a stable machine-readable string from docs/API_CONTRACT.md §4
 * that clients branch on; `$message` is human text and may be localized.
 */
class ApiException extends RuntimeException
{
    /**
     * @param  array<string, mixed>|null  $errors
     * @param  array<string, string>  $headers
     */
    public function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly int $status = 422,
        public readonly ?array $errors = null,
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }
}
