<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

/**
 * A picture at the width it is drawn at, for the admin.
 *
 * The lists drew the uploads themselves: the pictures on News came to 3.2 MB to
 * fill boxes 96 pixels wide. The site already has a resizer and keeps what it
 * has made, so the panel asks there. The rules are those of the frontend's
 * `lib/shot.ts`, and for the same reason: only our own uploads go through it,
 * because every other host on that list is one anybody could make us fetch.
 * A store that can send a smaller picture is asked for one; the rest stay.
 */
class Shot
{
    /** Widths the resizer accepts. Any other is refused. */
    public const WIDTHS = [64, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920];

    /** @param  string|null  $src  an address, or a path on the public disk */
    public static function cut(?string $src, int $width): ?string
    {
        if (blank($src)) {
            return null;
        }

        $url = preg_match('#^https?://#i', $src) ? $src : Storage::disk('public')->url($src);
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        $path = (string) parse_url($url, PHP_URL_PATH);

        if (str_starts_with($path, '/storage/') && in_array($host, self::ours(), true)) {
            return preg_match('/\.(png|jpe?g|webp|avif)$/i', $path)
                ? rtrim((string) config('app.frontend_url'), '/').'/_next/image?'.http_build_query(['url' => $url, 'w' => $width, 'q' => 75])
                : $url;
        }

        return match ($host) {
            'store-images.s-microsoft.com' => strtok($url, '?').'?'.http_build_query(['q' => 80, 'w' => $width]),
            'image.api.playstation.com' => strtok($url, '?').'?'.http_build_query(['w' => $width]),
            'images.igdb.com' => $width <= 384
                ? preg_replace('#/t_(?:original|1080p|720p|screenshot_huge)/#', '/t_screenshot_med/', $url)
                : $url,
            'shared.akamai.steamstatic.com' => $width <= 750
                ? str_replace('.1920x1080.', '.600x338.', $url)
                : $url,
            default => $url,
        };
    }

    /** @return list<string> */
    private static function ours(): array
    {
        return [
            strtolower((string) parse_url(Storage::disk('public')->url(''), PHP_URL_HOST)),
            'api-beta.techplay.gg',
        ];
    }
}
