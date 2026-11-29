<?php

namespace App\Modules\Returns\Models;

use Illuminate\Database\Eloquent\Model;

/** A photo the customer attached (an upload of purpose `return`). */
class ReturnImage extends Model
{
    protected $fillable = ['return_id', 'path'];
}
