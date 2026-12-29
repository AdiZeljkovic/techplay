<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Carries a fresh session from a provider's callback to the browser.
 *
 * Discord, Google and Battle.net send the visitor back to our API, and the API
 * has to pass the token on to another domain. It used to go in the address, and
 * an address is written down in places nobody thinks of: the browser's history,
 * the analytics page view, the access log. A token there is a working key for
 * as long as the session lasts.
 *
 * What travels now is a code that works once and for two minutes. The page
 * trades it for the token over POST.
 */
class SignInHandover
{
    private const TTL = 120;

    /** The address that finishes a sign-in with this token. */
    public static function address(string $token): string
    {
        $code = Str::random(64);

        Cache::put(self::key($code), $token, self::TTL);

        return config('app.frontend_url').'/auth/callback?code='.$code;
    }

    /** The token behind a code, the first time it is asked for and never again. */
    public static function redeem(string $code): ?string
    {
        return Cache::pull(self::key($code));
    }

    /** Hashed, so reading the cache's keys does not hand out codes. */
    private static function key(string $code): string
    {
        return 'auth:handover:'.hash('sha256', $code);
    }
}
