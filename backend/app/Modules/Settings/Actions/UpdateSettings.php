<?php

namespace App\Modules\Settings\Actions;

use App\Platform\Settings\Settings;
use Illuminate\Database\Eloquent\Model;

class UpdateSettings
{
    /**
     * Bulk update of known keys; money values are integer poisha.
     * Settings::setMany is one transaction and audits each changed key.
     *
     * @param  array<string, mixed>  $values
     */
    public function handle(array $values, Model $actor): void
    {
        Settings::setMany($values, $actor);
    }
}
