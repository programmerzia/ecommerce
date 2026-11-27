<?php

namespace App\Platform\Support;

use Symfony\Component\HtmlSanitizer\HtmlSanitizer as SymfonySanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Cleans editor HTML on write (symfony/html-sanitizer). Keeps the safe set: headings, paragraphs, lists, tables,
 * links, images, emphasis. Drops scripts, styles, forms, iframes, event handlers and `javascript:` URLs. Links may
 * be relative, https, http, mailto or tel; images relative or https. Stored HTML is therefore safe to render.
 */
final class HtmlSanitizer
{
    private static ?SymfonySanitizer $instance = null;

    public static function clean(string $html): string
    {
        return self::sanitizer()->sanitize($html);
    }

    private static function sanitizer(): SymfonySanitizer
    {
        return self::$instance ??= new SymfonySanitizer((new HtmlSanitizerConfig)
            ->allowSafeElements()
            ->allowRelativeLinks()
            ->allowRelativeMedias()
            ->allowLinkSchemes(['https', 'http', 'mailto', 'tel'])
            ->allowMediaSchemes(['https'])
            ->forceAttribute('a', 'rel', 'noopener noreferrer')
            ->withMaxInputLength(200000));
    }
}
