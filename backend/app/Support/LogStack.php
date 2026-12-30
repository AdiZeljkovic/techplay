<?php

namespace App\Support;

/**
 * Which channels the `stack` log channel writes to.
 *
 * config/logging.php asks here instead of spelling it out, because both rules
 * below were paid for and a config file cannot be tested.
 */
class LogStack
{
    /**
     * @param  string  $named  LOG_STACK as the environment gives it: "daily", "daily,telegram"…
     * @param  bool  $tracked  whether the error tracker (GlitchTip, through the Sentry SDK) has an address
     * @return list<string>
     */
    public static function channels(string $named, bool $tracked): array
    {
        /*
         * `telegram` is taken out by name, wherever it still stands.
         *
         * The channel was removed on 30 Dec 2026, and production's `.env` said
         * LOG_STACK=daily,telegram. A stack that names a channel which no
         * longer exists throws "Log [telegram] is not defined" on every write,
         * and from inside a request that is a 500. An `.env` nobody remembered
         * to edit must not be able to do that.
         */
        $channels = array_values(array_unique(array_diff(
            array_filter(array_map('trim', explode(',', $named))),
            ['telegram'],
        )));

        if ($channels === []) {
            $channels = ['single'];
        }

        /*
         * The tracker is not something to remember in `.env`.
         *
         * For months the SDK was installed, had its DSN, and received nothing:
         * measured on 30 Dec 2026, GlitchTip's Backend project held no event at
         * all while a comment in LoggingService said errors reached it. Nothing
         * handed it anything. So wherever the tracker has an address, the stack
         * writes to it, and an error that reaches the log file reaches GlitchTip.
         */
        if ($tracked && ! in_array('sentry', $channels, true)) {
            $channels[] = 'sentry';
        }

        return $channels;
    }
}
