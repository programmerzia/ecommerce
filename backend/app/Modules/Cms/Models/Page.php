<?php

namespace App\Modules\Cms\Models;

use Illuminate\Database\Eloquent\Model;

/** A static page (about, privacy, FAQ ...). Bodies are sanitised HTML, written only by CreatePage and UpdatePage. */
class Page extends Model
{
    protected $table = 'cms_pages';

    protected $fillable = ['slug', 'title_en', 'title_bn', 'body_en', 'body_bn', 'meta_title', 'meta_description', 'is_published'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }
}
