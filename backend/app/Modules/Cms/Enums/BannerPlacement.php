<?php

namespace App\Modules\Cms\Enums;

/** Where on the home page a banner shows: the main slider, the promo tiles under it, or a thin strip. */
enum BannerPlacement: string
{
    case Hero = 'hero';
    case Promo = 'promo';
    case Strip = 'strip';
}
