<?php

namespace App\Platform\Support;

use Symfony\Component\HttpFoundation\StreamedResponse;

/** CSV in and out for the admin imports and exports: UTF-8 with a BOM (so Excel shows Bangla), comma separated. */
final class Csv
{
    /**
     * Reads a CSV file. Header names are lower-cased and trimmed; a blank line is skipped. `row` is the 1-based line
     * number in the file (the header is line 1) so a report can point at it.
     *
     * @return array{headers: list<string>, rows: list<array{row: int, data: array<string, string>}>}
     */
    public static function read(string $path, int $maxRows = 5000): array
    {
        $handle = fopen($path, 'rb');
        if ($handle === false) {
            return ['headers' => [], 'rows' => []];
        }

        $headers = [];
        $rows = [];
        $line = 0;
        while (($cells = fgetcsv($handle, 0, ',', '"', '')) !== false) {
            $line++;
            if ($line === 1) {
                $cells[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) ($cells[0] ?? ''));
                $headers = array_map(fn ($h) => strtolower(trim((string) $h)), $cells);

                continue;
            }
            if ($cells === [null] || count(array_filter($cells, fn ($c) => trim((string) $c) !== '')) === 0) {
                continue;
            }
            if (count($rows) >= $maxRows) {
                break;
            }
            $data = [];
            foreach ($headers as $i => $name) {
                $data[$name] = trim((string) ($cells[$i] ?? ''));
            }
            $rows[] = ['row' => $line, 'data' => $data];
        }
        fclose($handle);

        return ['headers' => $headers, 'rows' => $rows];
    }

    /**
     * A streamed CSV download: BOM, header line, then each row from the generator (memory stays flat).
     *
     * @param  list<string>  $headers
     * @param  iterable<list<scalar|null>>  $rows
     */
    public static function download(string $filename, array $headers, iterable $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($headers, $rows) {
            $out = fopen('php://output', 'wb');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers, ',', '"', '');
            foreach ($rows as $row) {
                fputcsv($out, array_map(fn ($v) => self::safe($v), $row), ',', '"', '');
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** A cell that starts with = + - @ would run as a formula in Excel: prefix it (numbers are left alone). */
    private static function safe(mixed $value): mixed
    {
        if (is_string($value) && $value !== '' && in_array($value[0], ['=', '+', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
