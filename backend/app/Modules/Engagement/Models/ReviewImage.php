<?php

namespace App\Modules\Engagement\Models;

use Illuminate\Database\Eloquent\Model;

class ReviewImage extends Model
{
    protected $fillable = ['review_id', 'path'];
}
