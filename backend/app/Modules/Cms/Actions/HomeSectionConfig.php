<?php

namespace App\Modules\Cms\Actions;

use App\Modules\Cms\Enums\HomeSectionType;

/** Keeps only the config keys a section type uses, as integers, with the default limit filled in. */
final class HomeSectionConfig
{
    public const DEFAULT_LIMIT = 8;

    /**
     * @param  array<string, mixed>|null  $config
     * @return array<string, mixed>
     */
    public static function normalise(HomeSectionType $type, ?array $config): array
    {
        $config ??= [];

        return match ($type) {
            HomeSectionType::Featured, HomeSectionType::NewArrivals, HomeSectionType::BestSelling => [
                'limit' => (int) ($config['limit'] ?? self::DEFAULT_LIMIT),
            ],
            HomeSectionType::CategoryProducts => [
                'category_id' => (int) $config['category_id'],
                'limit' => (int) ($config['limit'] ?? self::DEFAULT_LIMIT),
            ],
            HomeSectionType::ManualProducts => ['product_ids' => array_map('intval', array_values($config['product_ids']))],
            HomeSectionType::CategoryGrid => ['category_ids' => array_map('intval', array_values($config['category_ids']))],
        };
    }
}
