<?php

namespace App\Platform\Http;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

/**
 * Converts every exception raised under /api/* into the error envelope,
 * so no endpoint can leak a framework-shaped error or a stack trace.
 */
final class ExceptionRenderer
{
    public static function register(Exceptions $exceptions): void
    {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*') || $request->expectsJson());

        $exceptions->dontReport(ApiException::class);

        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return match (true) {
                $e instanceof ApiException => ApiResponse::error($e->getMessage(), $e->errorCode, $e->status, $e->errors, $e->headers),
                $e instanceof ValidationException => ApiResponse::error(__('Validation failed'), 'VALIDATION_FAILED', 422, $e->errors()),
                $e instanceof AuthenticationException => ApiResponse::error(__('Authentication required'), 'UNAUTHENTICATED', 401),
                $e instanceof AccessDeniedHttpException => ApiResponse::error(__('You do not have permission to do this'), 'FORBIDDEN', 403),
                $e instanceof NotFoundHttpException => ApiResponse::error(__('Resource not found'), 'NOT_FOUND', 404),
                $e instanceof ThrottleRequestsException => ApiResponse::error(__('Too many requests'), 'RATE_LIMITED', 429, null, $e->getHeaders()),
                $e instanceof HttpExceptionInterface => ApiResponse::error(
                    $e->getMessage() ?: __('Request failed'), 'HTTP_'.$e->getStatusCode(), $e->getStatusCode(), null, $e->getHeaders(),
                ),
                default => ApiResponse::error(
                    config('app.debug') ? $e->getMessage() : __('Something went wrong'), 'SERVER_ERROR', 500,
                ),
            };
        });
    }
}
