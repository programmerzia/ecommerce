<?php

namespace App\Modules\Geo\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Division extends Model
{
    public $timestamps = false;

    public $incrementing = false;

    protected $fillable = ['id', 'name_en', 'name_bn'];

    public function districts(): HasMany
    {
        return $this->hasMany(District::class);
    }
}
