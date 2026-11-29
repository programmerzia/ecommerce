<?php

namespace App\Modules\Reporting\Exports;

use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Streams rows as a CSV file: UTF-8 with a byte order mark (Excel then shows Bangla correctly), at most `MAX_ROWS` data rows,
 * money as plain decimals, and a leading quote on text that a spreadsheet would run as a formula.
 */
final class CsvExport
{
    public const MAX_ROWS = 50000;

    /**
     * @param  list<string>  $header
     * @param  iterable<list<scalar|null>>  $rows
     */
    public static function response(string $filename, array $header, iterable $rows): StreamedResponse
    {
        return new StreamedResponse(function () use ($header, $rows): void {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $header, ',', '"', '');
            $count = 0;
            foreach ($rows as $row) {
                fputcsv($out, array_map(self::cell(...), $row), ',', '"', '');
                if (++$count >= self::MAX_ROWS) {
                    break;
                }
                if ($count % 1000 === 0) {
                    flush();
                }
            }
            fclose($out);
        }, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'no-store',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    private static function cell(mixed $value): string
    {
        if ($value === null) {
            return '';
        }
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }
        $text = (string) $value;
        if ($text !== '' && (str_contains("=+@\t\r", $text[0]) || ($text[0] === '-' && ! is_numeric($text)))) {
            return "'".$text;
        }

        return $text;
    }
}
