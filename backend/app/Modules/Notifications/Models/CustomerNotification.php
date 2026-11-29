<?php

namespace App\Modules\Notifications\Models;

use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;

/** One in-app message in a customer's inbox (NTF-04). Exposed by public_id. */
class CustomerNotification extends Model
{
    use HasPublicId;

    protected $fillable = ['customer_id', 'type', 'title_en', 'title_bn', 'body_en', 'body_bn', 'order_public_id', 'dedupe_key', 'read_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }
}
