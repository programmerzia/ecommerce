<?php

namespace App\Platform\Settings;

use Illuminate\Contracts\Validation\ValidationRule;

/** One known setting. Money defaults and values are integer poisha. */
final class SettingDefinition
{
    /**
     * @param  'int'|'bool'|'string'|'money'|'json'  $type
     * @param  list<string|ValidationRule>  $rules  extra validation on top of the type's own
     */
    public function __construct(
        public readonly string $key,
        public readonly string $type,
        public readonly mixed $default,
        public readonly string $description,
        public readonly string $group,
        public readonly array $rules = [],
    ) {}
}
