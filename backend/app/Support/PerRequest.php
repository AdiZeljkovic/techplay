<?php

namespace App\Support;

use Closure;

/**
 * One answer for one question, for as long as one request lasts.
 *
 * The writing screen asks who else goes after a phrase from the score on the
 * button, from the list of checks and from the links beside it, and Filament
 * evaluates each of those several times a render: 104 queries for one preview
 * on 2 January 2027, most of them the same six.
 *
 * Kept on the request and not in a static, which under Octane would outlive it.
 */
final class PerRequest
{
    private const KEPT = 'kept-answers';

    public static function remember(string $key, Closure $work): mixed
    {
        // A queue worker has one request object for its whole life.
        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            return $work();
        }

        $kept = request()->attributes->get(self::KEPT, []);

        if (! array_key_exists($key, $kept)) {
            $answer = $work();
            // Read again: the work may have kept answers of its own.
            $kept = [...request()->attributes->get(self::KEPT, []), $key => $answer];
            request()->attributes->set(self::KEPT, $kept);
        }

        return $kept[$key];
    }

    /** After something they were answers about has changed. */
    public static function forget(): void
    {
        request()->attributes->remove(self::KEPT);
    }
}
