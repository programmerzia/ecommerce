<?php

namespace App\Modules\Cart\Http\Requests;

use App\Modules\Cart\Support\CartOwner;

class MergeCartRequest extends CartRequest
{
    /** The raw guest token to fold in (the Bearer token says who signed in). */
    public function guestToken(): string
    {
        return CartOwner::guestToken($this);
    }
}
