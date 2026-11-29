<?php

namespace App\Modules\Engagement\Models;

use App\Modules\Engagement\Enums\ReviewStatus;
use App\Platform\Support\HasPublicId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductReview extends Model
{
    use HasPublicId;

    protected $fillable = ['product_id', 'customer_id', 'order_item_id', 'rating', 'title', 'body', 'status',
        'moderated_by', 'moderated_at', 'reply_en', 'reply_bn', 'replied_at', 'replied_by'];

    protected function casts(): array
    {
        return [
            'status' => ReviewStatus::class,
            'rating' => 'integer',
            'moderated_at' => 'datetime',
            'replied_at' => 'datetime',
        ];
    }

    public function images(): HasMany
    {
        return $this->hasMany(ReviewImage::class, 'review_id')->orderBy('id');
    }
}
