<?php

use Symfony\Component\Finder\Finder;

/*
| FND-03. Every user-facing string goes through __() and must exist in lang/bn.json.
| Add the Bangla text to lang/bn.json in the same change that adds the string.
*/

/**
 * Every literal first argument of __() / trans() under app/, found by tokenising the PHP files (so it sees
 * double-quoted and concatenated strings, and ignores comments).
 *
 * @return array{keys: list<string>, dynamic: list<string>}
 */
function translationKeysInApp(): array
{
    $keys = [];
    $dynamic = [];

    foreach (Finder::create()->files()->name('*.php')->in(app_path()) as $file) {
        $tokens = token_get_all($file->getContents());
        $count = count($tokens);
        $skip = function (int $i) use ($tokens): int {
            while (is_array($tokens[$i]) && $tokens[$i][0] === T_WHITESPACE) {
                $i++;
            }

            return $i;
        };

        for ($i = 0; $i < $count; $i++) {
            if (! is_array($tokens[$i]) || $tokens[$i][0] !== T_STRING || ! in_array($tokens[$i][1], ['__', 'trans'], true)) {
                continue;
            }
            $before = $tokens[$i - 1][0] ?? null;
            if (in_array($before, [T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_FUNCTION], true)) {
                continue;
            }
            $j = $skip($i + 1);
            if ($tokens[$j] !== '(') {
                continue;
            }
            $j = $skip($j + 1);

            $text = '';
            $literal = false;
            while (is_array($tokens[$j]) && $tokens[$j][0] === T_CONSTANT_ENCAPSED_STRING) {
                $quote = $tokens[$j][1][0];
                $body = substr($tokens[$j][1], 1, -1);
                $text .= $quote === "'" ? str_replace(["\\'", '\\\\'], ["'", '\\'], $body) : stripcslashes($body);
                $literal = true;
                $j = $skip($j + 1);
                if ($tokens[$j] === '.') {
                    $j = $skip($j + 1);
                } else {
                    break;
                }
            }

            if ($literal && ($tokens[$j] === ',' || $tokens[$j] === ')')) {
                $keys[$text] = true;
            } else {
                $dynamic[] = $file->getRelativePathname().':'.$tokens[$i][2];
            }
        }
    }

    ksort($keys);

    return ['keys' => array_keys($keys), 'dynamic' => $dynamic];
}

/** @return list<string> the `:placeholder` names in a message, sorted */
function translationPlaceholders(string $message): array
{
    preg_match_all('/:([A-Za-z_]+)/', $message, $m);
    $names = array_unique($m[1]);
    sort($names);

    return $names;
}

it('has a Bangla translation for every __() string in the app', function () {
    $bn = json_decode(file_get_contents(lang_path('bn.json')), true, flags: JSON_THROW_ON_ERROR);
    $missing = array_values(array_diff(translationKeysInApp()['keys'], array_keys($bn)));

    expect($missing)->toBe([], 'Add these to lang/bn.json: '.json_encode($missing, JSON_UNESCAPED_UNICODE));
});

it('translates only strings that exist, and leaves none empty', function () {
    $bn = json_decode(file_get_contents(lang_path('bn.json')), true, flags: JSON_THROW_ON_ERROR);
    $stale = array_values(array_diff(array_keys($bn), translationKeysInApp()['keys']));

    expect($stale)->toBe([], 'Remove these from lang/bn.json (no __() uses them): '.json_encode($stale, JSON_UNESCAPED_UNICODE))
        ->and(array_keys(array_filter($bn, fn ($t) => trim((string) $t) === '')))->toBe([]);
});

it('keeps every :placeholder of the English text in the Bangla text', function () {
    $bn = json_decode(file_get_contents(lang_path('bn.json')), true, flags: JSON_THROW_ON_ERROR);
    $broken = [];

    foreach ($bn as $english => $bangla) {
        if (translationPlaceholders($english) !== translationPlaceholders($bangla)) {
            $broken[] = $english;
        }
    }

    expect($broken)->toBe([]);
});

it('translates with a non-literal __() argument nowhere, so the check above sees everything', function () {
    expect(translationKeysInApp()['dynamic'])->toBe([]);
});

it('really translates: Bangla for Accept-Language bn, English otherwise', function () {
    $this->getJson('/api/v1/auth/profile', ['Accept-Language' => 'bn'])->assertUnauthorized()
        ->assertHeader('Content-Language', 'bn');

    $this->postJson('/api/v1/admin/auth/login', ['email' => 'nobody@example.test', 'password' => 'nope-nope-nope'], ['Accept-Language' => 'bn'])
        ->assertStatus(401)->assertJsonPath('message', 'ইমেইল বা পাসওয়ার্ড সঠিক নয়');
    $this->postJson('/api/v1/admin/auth/login', ['email' => 'nobody@example.test', 'password' => 'nope-nope-nope'], ['Accept-Language' => 'en'])
        ->assertStatus(401)->assertJsonPath('message', 'The email or password is incorrect');
    $this->postJson('/api/v1/admin/auth/login', ['email' => 'nobody@example.test', 'password' => 'nope-nope-nope'])
        ->assertJsonPath('message', 'The email or password is incorrect');
});

it('fills :placeholders in Bangla messages', function () {
    app()->setLocale('bn');

    expect(__('Too many attempts. Try again in :seconds seconds.', ['seconds' => 30]))->toBe('অনেকবার চেষ্টা করা হয়েছে। 30 সেকেন্ড পরে আবার চেষ্টা করুন।');
});
