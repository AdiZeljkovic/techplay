<?php

namespace App\Support;

/**
 * The address of an uploaded file, from APP_URL.
 *
 * Not asset(): that takes the host of whoever is asking, and these answers are
 * cached for everybody. The frontend asks over the server's inside address, so
 * one such question could leave a page with pictures no reader can open.
 */
final class UploadUrl
{
    public static function of(string $path): string
    {
        return rtrim((string) config('app.url'), '/').'/storage/'.ltrim($path, '/');
    }
}
