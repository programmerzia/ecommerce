<?php

namespace App\Console\Demo;

use App\Platform\Media\StoreImage;
use App\Platform\Media\Upload;
use GdImage;
use Illuminate\Http\UploadedFile;

/**
 * Placeholder artwork for the demo data, drawn with GD and stored through the real upload pipeline (StoreImage),
 * so product_images, brands, categories and banners all point at stored uploads. Text uses a TrueType font when the
 * machine has one (DejaVu Sans Bold) and falls back to GD's built-in font otherwise.
 */
final class DemoImages
{
    private const FONTS = [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
        '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
        '/usr/share/fonts/truetype/ubuntu/Ubuntu-B.ttf',
    ];

    /** Top-level category slug => [from, to] colours. */
    private const PALETTES = [
        'mobiles-tablets' => ['#4F46E5', '#06B6D4'],
        'laptops-computers' => ['#0F172A', '#475569'],
        'audio-wearables' => ['#DB2777', '#F97316'],
        'tv-home-appliances' => ['#0D9488', '#2563EB'],
        'mens-fashion' => ['#1E3A8A', '#6366F1'],
        'womens-fashion' => ['#BE123C', '#F472B6'],
        'beauty-personal-care' => ['#7C3AED', '#F9A8D4'],
        'home-lifestyle' => ['#B45309', '#FBBF24'],
        'default' => ['#334155', '#64748B'],
    ];

    private ?string $font;

    public function __construct()
    {
        $this->font = null;
        foreach (self::FONTS as $candidate) {
            if (is_file($candidate) && function_exists('imagettftext')) {
                $this->font = $candidate;
                break;
            }
        }
    }

    public function hasFont(): bool
    {
        return $this->font !== null;
    }

    /** 1000x1000 product image; `$n` (0, 1, 2) varies the composition. */
    public function product(string $palette, string $brand, string $name, int $n, ?string $label = null): Upload
    {
        $img = $this->gradient(1000, 1000, $palette, $n);
        $this->circles($img, 1000, 1000, $n);
        $this->card($img, 120, 160, 880, 840, 36);

        $dark = $this->color($img, '#0F172A');
        $muted = $this->color($img, '#64748B');

        $this->text($img, strtoupper($brand), 30, 190, 280, $muted, 7);
        $lines = $this->wrap($name, 56, 640);
        $y = 400;
        foreach (array_slice($lines, 0, 4) as $line) {
            $this->text($img, $line, 56, 190, $y, $dark);
            $y += 78;
        }
        $this->text($img, $label ?? ['FRONT VIEW', 'SIDE VIEW', 'IN THE BOX'][$n % 3], 26, 190, 780, $muted, 4);

        return $this->store($img, 'product', $name);
    }

    /** A real photo from disk, centred on a white 1000x1000 square (transparent backgrounds become white). */
    public function photo(string $file, string $purpose = 'product'): Upload
    {
        $src = imagecreatefromstring((string) file_get_contents($file));
        if ($src === false) {
            throw new \RuntimeException("Not a readable image: {$file}");
        }
        $img = imagecreatetruecolor(1000, 1000);
        imagefill($img, 0, 0, (int) imagecolorallocate($img, 255, 255, 255));
        [$w, $h] = [imagesx($src), imagesy($src)];
        $scale = min(920 / $w, 920 / $h);
        [$nw, $nh] = [(int) round($w * $scale), (int) round($h * $scale)];
        imagecopyresampled($img, $src, intdiv(1000 - $nw, 2), intdiv(1000 - $nh, 2), 0, 0, $nw, $nh, $w, $h);

        return $this->store($img, $purpose, basename($file));
    }

    public function category(string $palette, string $name): Upload
    {
        $img = $this->gradient(800, 800, $palette, 1);
        $this->circles($img, 800, 800, 1);
        $this->card($img, 100, 280, 700, 520, 36);
        $y = 400;
        foreach (array_slice($this->wrap($name, 48, 540), 0, 2) as $line) {
            $this->text($img, $line, 48, 140, $y, $this->color($img, '#0F172A'));
            $y += 70;
        }

        return $this->store($img, 'category', $name);
    }

    /** Brand initials in a circle on a white square. */
    public function brand(string $name, int $seed): Upload
    {
        $img = imagecreatetruecolor(400, 400);
        imagefill($img, 0, 0, $this->color($img, '#FFFFFF'));
        $hues = [['#4F46E5', '#FFFFFF'], ['#0F766E', '#FFFFFF'], ['#BE123C', '#FFFFFF'], ['#B45309', '#FFFFFF'], ['#1D4ED8', '#FFFFFF'], ['#7C3AED', '#FFFFFF']];
        [$bg, $fg] = $hues[$seed % count($hues)];
        imagefilledellipse($img, 200, 200, 340, 340, $this->color($img, $bg));
        $words = preg_split('/\s+/', trim($name)) ?: [$name];
        $initials = strtoupper(count($words) > 1 ? mb_substr($words[0], 0, 1).mb_substr($words[1], 0, 1) : mb_substr($name, 0, 2));
        $this->text($img, $initials, 110, 200, 200, $this->color($img, $fg), 0, true);

        return $this->store($img, 'brand', $name);
    }

    /** 1600x600 hero banner or a smaller promo; headline and sub-line on a gradient. */
    public function banner(string $palette, string $headline, string $subline, int $width = 1600, int $height = 600, int $variant = 0): Upload
    {
        $img = $this->gradient($width, $height, $palette, $variant);
        $this->circles($img, $width, $height, $variant + 1);
        $white = $this->color($img, '#FFFFFF');
        $headline = str_replace('৳', 'Tk ', $headline);
        $subline = str_replace('৳', 'Tk ', $subline);
        $scale = min($width / 1600, 1.0);
        $x = (int) (100 * max($scale, 0.5));
        if ($height < 300) {
            // A thin strip: one headline and one sub-line, no button.
            $this->text($img, $headline, 44, $x, (int) ($height * 0.48), $white);
            $this->text($img, $subline, 26, $x, (int) ($height * 0.78), $this->color($img, '#FFFFFF', 15));

            return $this->store($img, 'banner', $headline);
        }
        $size = (int) (66 * max($scale, 0.55));
        $y = (int) ($height * 0.30) + $size;
        foreach (array_slice($this->wrap($headline, $size, (int) ($width * 0.72)), 0, 2) as $line) {
            $this->text($img, $line, $size, $x, $y, $white);
            $y += (int) ($size * 1.25);
        }
        $sub = (int) (32 * max($scale, 0.6));
        $this->text($img, $subline, $sub, $x, $y + (int) ($sub * 0.4), $this->color($img, '#FFFFFF', 15));
        $bh = (int) ($sub * 2.1);
        $top = $y + (int) ($sub * 1.4);
        $this->roundedRect($img, $x, $top, $x + (int) ($sub * 8), $top + $bh, (int) ($bh / 2), $white);
        $this->text($img, 'SHOP NOW', (int) ($sub * 0.8), $x + (int) ($sub * 1.3), $top + (int) ($bh * 0.65), $this->color($img, '#0F172A'), 3);

        return $this->store($img, 'banner', $headline);
    }

    /**
     * Banner artwork without any lettering (the storefront draws the headline itself): a gradient with product photos on it.
     * `$align` is "center" for hero slides (the storefront crops them to the middle) or "right" for promo cards.
     *
     * @param  list<string>  $files  product photos, transparent backgrounds preferred
     */
    public function bannerArt(string $palette, array $files, int $width, int $height, int $variant = 0, string $align = 'center'): Upload
    {
        $img = $this->gradient($width, $height, $palette, $variant);
        $this->circles($img, $width, $height, $variant + 1);
        imagealphablending($img, true);

        $files = array_slice($files, 0, $width >= $height * 2 ? 3 : 1);
        $box = (int) ($height * 0.82);
        $gap = (int) ($box * 0.08);
        $total = count($files) * $box + (count($files) - 1) * $gap;
        $x = $align === 'right' ? $width - $total - (int) ($height * 0.12) : intdiv($width - $total, 2);
        foreach ($files as $file) {
            $src = imagecreatefromstring((string) file_get_contents($file));
            if ($src === false) {
                continue;
            }
            [$w, $h] = [imagesx($src), imagesy($src)];
            $scale = min($box / $w, $box / $h);
            [$nw, $nh] = [(int) round($w * $scale), (int) round($h * $scale)];
            imagecopyresampled($img, $src, $x + intdiv($box - $nw, 2), intdiv($height - $nh, 2), 0, 0, $nw, $nh, $w, $h);
            $x += $box + $gap;
        }

        return $this->store($img, 'banner', 'banner-art');
    }

    public static function palette(string $topCategorySlug): string
    {
        return array_key_exists($topCategorySlug, self::PALETTES) ? $topCategorySlug : 'default';
    }

    /** @return array{0: string, 1: string} */
    public static function colours(string $palette): array
    {
        return self::PALETTES[$palette] ?? self::PALETTES['default'];
    }

    private function gradient(int $w, int $h, string $palette, int $variant): GdImage
    {
        [$a, $b] = self::colours($palette);
        if ($variant % 3 === 2) {
            [$a, $b] = [$b, $a];
        }
        [$r1, $g1, $b1] = $this->rgb($a);
        [$r2, $g2, $b2] = $this->rgb($b);

        // Computed on a small canvas and scaled up: smooth, and fast.
        $small = imagecreatetruecolor(64, 64);
        for ($y = 0; $y < 64; $y++) {
            for ($x = 0; $x < 64; $x++) {
                $t = $variant % 2 === 0 ? ($x + $y) / 126 : ($y / 63 * 0.7 + $x / 63 * 0.3);
                imagesetpixel($small, $x, $y, (int) imagecolorallocate($small, (int) ($r1 + ($r2 - $r1) * $t), (int) ($g1 + ($g2 - $g1) * $t), (int) ($b1 + ($b2 - $b1) * $t)));
            }
        }
        $img = imagecreatetruecolor($w, $h);
        imagecopyresampled($img, $small, 0, 0, 0, 0, $w, $h, 64, 64);

        return $img;
    }

    private function circles(GdImage $img, int $w, int $h, int $n): void
    {
        imagealphablending($img, true);
        $soft = $this->color($img, '#FFFFFF', 108);
        $softer = $this->color($img, '#FFFFFF', 116);
        $positions = [[0.9, 0.1, 0.55], [0.05, 0.95, 0.45], [0.95, 0.9, 0.4]];
        [$cx, $cy, $r] = $positions[$n % 3];
        imagefilledellipse($img, (int) ($w * $cx), (int) ($h * $cy), (int) (min($w, $h) * $r * 2), (int) (min($w, $h) * $r * 2), $soft);
        imagefilledellipse($img, (int) ($w * (1 - $cx)), (int) ($h * (1 - $cy)), (int) (min($w, $h) * $r), (int) (min($w, $h) * $r), $softer);
    }

    private function card(GdImage $img, int $x1, int $y1, int $x2, int $y2, int $radius): void
    {
        $this->roundedRect($img, $x1 + 8, $y1 + 14, $x2 + 8, $y2 + 14, $radius, $this->color($img, '#000000', 108));   // shadow
        $this->roundedRect($img, $x1, $y1, $x2, $y2, $radius, $this->color($img, '#FFFFFF', 8));
    }

    /** Filled rounded rectangle drawn without overlapping pieces, so a translucent colour stays even. */
    private function roundedRect(GdImage $img, int $x1, int $y1, int $x2, int $y2, int $r, int $color): void
    {
        imagefilledrectangle($img, $x1 + $r, $y1, $x2 - $r - 1, $y2, $color);
        imagefilledrectangle($img, $x1, $y1 + $r, $x1 + $r - 1, $y2 - $r, $color);
        imagefilledrectangle($img, $x2 - $r, $y1 + $r, $x2, $y2 - $r, $color);
        $d = $r * 2;
        imagefilledarc($img, $x1 + $r, $y1 + $r, $d, $d, 180, 270, $color, IMG_ARC_PIE);
        imagefilledarc($img, $x2 - $r, $y1 + $r, $d, $d, 270, 360, $color, IMG_ARC_PIE);
        imagefilledarc($img, $x1 + $r, $y2 - $r, $d, $d, 90, 180, $color, IMG_ARC_PIE);
        imagefilledarc($img, $x2 - $r, $y2 - $r, $d, $d, 0, 90, $color, IMG_ARC_PIE);
    }

    /** Draws text with its baseline at $y (TTF) and the left edge at $x; `$center` centres it on $x,$y instead. */
    private function text(GdImage $img, string $text, int $size, int $x, int $y, int $color, int $spacing = 0, bool $center = false): void
    {
        if ($this->font === null) {
            $font = $size > 60 ? 5 : ($size > 30 ? 4 : 3);
            $width = imagefontwidth($font) * strlen($text);
            imagestring($img, $font, $center ? $x - intdiv($width, 2) : $x, $center ? $y - 8 : $y - imagefontheight($font), $text, $color);

            return;
        }
        if ($spacing > 0) {
            // Letter-spaced small caps: draw glyph by glyph.
            foreach (mb_str_split($text) as $char) {
                imagettftext($img, $size, 0, $x, $y, $color, $this->font, $char);
                $box = imagettfbbox($size, 0, $this->font, $char);
                $x += ($box[2] - $box[0]) + $spacing;
            }

            return;
        }
        if ($center) {
            $box = imagettfbbox($size, 0, $this->font, $text);
            $x -= intdiv($box[2] - $box[0], 2);
            $y += intdiv($box[1] - $box[7], 2);
        }
        imagettftext($img, $size, 0, $x, $y, $color, $this->font, $text);
    }

    /** @return list<string> */
    private function wrap(string $text, int $size, int $maxWidth): array
    {
        $words = preg_split('/\s+/', trim($text)) ?: [];
        $lines = [];
        $line = '';
        foreach ($words as $word) {
            $try = $line === '' ? $word : $line.' '.$word;
            if ($line !== '' && $this->width($try, $size) > $maxWidth) {
                $lines[] = $line;
                $line = $word;
            } else {
                $line = $try;
            }
        }
        if ($line !== '') {
            $lines[] = $line;
        }

        return $lines;
    }

    private function width(string $text, int $size): int
    {
        if ($this->font === null) {
            return imagefontwidth(4) * strlen($text) * 3;   // the bitmap fallback is never wrapped by size
        }
        $box = imagettfbbox($size, 0, $this->font, $text);

        return $box[2] - $box[0];
    }

    /** @param  int  $alpha  0 opaque .. 127 transparent */
    private function color(GdImage $img, string $hex, int $alpha = 0): int
    {
        [$r, $g, $b] = $this->rgb($hex);

        return (int) imagecolorallocatealpha($img, $r, $g, $b, $alpha);
    }

    /** @return array{0: int, 1: int, 2: int} */
    private function rgb(string $hex): array
    {
        $hex = ltrim($hex, '#');

        return [hexdec(substr($hex, 0, 2)), hexdec(substr($hex, 2, 2)), hexdec(substr($hex, 4, 2))];
    }

    private function store(GdImage $img, string $purpose, string $name): Upload
    {
        $file = tempnam(sys_get_temp_dir(), 'demo');
        imagejpeg($img, $file, 86);
        $upload = app(StoreImage::class)->handle(new UploadedFile($file, 'demo.jpg', 'image/jpeg', null, true), $purpose);
        @unlink($file);

        return $upload;
    }
}
