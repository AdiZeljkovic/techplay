<?php

namespace App\Services;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Ties a trip to Discord, Google or Battle.net to the browser that began it.
 *
 * `state` alone proves that somebody started a sign-in here, not who. Without
 * the second half, a finished callback address can be sent to another person:
 * they open it and are signed in to the sender's account, and everything they
 * add from then on is the sender's. The same trick on the Connect button hangs
 * the visitor's Discord on the sender's account.
 *
 * So the state is also put in a cookie, and the callback wants both to say the
 * same. The cookie is host-only and sent on the way back because that is a
 * top-level visit (SameSite=Lax). It is listed in bootstrap/app.php as not
 * encrypted: Sanctum encrypts cookies only for requests that come from our own
 * pages, and the way back comes from the provider's.
 */
class OauthHandshake
{
    public const COOKIE = 'tp_oauth';

    /** Seconds a visitor has to finish at the provider. */
    public const TTL = 600;

    public static function cookie(Request $request, string $state): Cookie
    {
        return new Cookie(self::COOKIE, $state, time() + self::TTL, '/api/v1/auth', null, $request->isSecure(), true, false, Cookie::SAMESITE_LAX);
    }

    /** Is this the browser that was given this state? */
    public static function matches(Request $request): bool
    {
        $state = $request->query('state');
        $held = $request->cookie(self::COOKIE);

        return is_string($state) && is_string($held) && $state !== '' && hash_equals($held, $state);
    }
}
