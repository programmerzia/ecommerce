<?php

namespace App\Modules\Notifications\Support;

/** Replaces `{placeholder}` tokens. A placeholder with no value renders as an empty string, never as the raw token. */
final class TemplateRenderer
{
    /** @param array<string, scalar|null> $variables */
    public static function render(string $body, array $variables): string
    {
        $out = preg_replace_callback('/\{(\w+)\}/', fn (array $m) => (string) ($variables[$m[1]] ?? ''), $body);

        // An empty placeholder can leave a doubled space or a dangling "Track: ".
        return trim(preg_replace('/[ \t]{2,}/', ' ', $out));
    }

    /** @return list<string> every placeholder name used in the body */
    public static function placeholdersIn(string $body): array
    {
        preg_match_all('/\{(\w+)\}/', $body, $m);

        return array_values(array_unique($m[1]));
    }
}
