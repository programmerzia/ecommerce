<?php

namespace App\Modules\Cart\Support;

use App\Platform\Http\ApiException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;

/**
 * Who a cart belongs to: the signed-in customer (Bearer token), else the guest whose `X-Guest-Token` it is.
 * The token is a random opaque string made by the client; only its sha256 hash is stored.
 */
final readonly class CartOwner
{
    public const TOKEN_PATTERN = '/^[A-Za-z0-9_-]{32,128}$/';

    private function __construct(public ?int $customerId, public ?string $guestHash) {}

    public static function customer(int $customerId): self
    {
        return new self($customerId, null);
    }

    public static function guest(string $token): self
    {
        return new self(null, hash('sha256', $token));
    }

    /**
     * @param  bool  $required  false for reads: a guest without a token simply has no cart (null)
     *
     * @throws AuthenticationException a Bearer token was sent but is not a valid customer token
     * @throws ApiException GUEST_TOKEN_REQUIRED / GUEST_TOKEN_INVALID
     */
    public static function fromRequest(Request $request, bool $required = true): ?self
    {
        if ($request->bearerToken() !== null) {
            $customer = $request->user('customer');

            return $customer ? self::customer($customer->getAuthIdentifier()) : throw new AuthenticationException;
        }

        $token = self::guestToken($request, $required);

        return $token === null ? null : self::guest($token);
    }

    /** The raw `X-Guest-Token` header, validated; null when absent and not required. */
    public static function guestToken(Request $request, bool $required = true): ?string
    {
        $token = $request->header('X-Guest-Token');

        if ($token === null || $token === '') {
            return $required ? throw new ApiException('GUEST_TOKEN_REQUIRED', __('Send the X-Guest-Token header, or sign in.'), 422) : null;
        }

        if (! is_string($token) || ! preg_match(self::TOKEN_PATTERN, $token)) {
            throw new ApiException('GUEST_TOKEN_INVALID', __('X-Guest-Token must be 32 to 128 random characters (letters, digits, - and _).'), 422);
        }

        return $token;
    }

    /** Rate-limit key: stable per owner, never the raw token. */
    public function key(): string
    {
        return $this->customerId !== null ? 'c:'.$this->customerId : 'g:'.$this->guestHash;
    }
}
