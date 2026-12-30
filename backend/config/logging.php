<?php

use App\Support\LogStack;
use Monolog\Handler\NullHandler;
use Monolog\Handler\StreamHandler;
use Monolog\Handler\SyslogUdpHandler;
use Monolog\Processor\PsrLogMessageProcessor;

return [

    /*
    |--------------------------------------------------------------------------
    | Default Log Channel
    |--------------------------------------------------------------------------
    |
    | This option defines the default log channel that is utilized to write
    | messages to your logs. The value provided here should match one of
    | the channels present in the list of "channels" configured below.
    |
    */

    'default' => env('LOG_CHANNEL', 'stack'),

    /*
    |--------------------------------------------------------------------------
    | Deprecations Log Channel
    |--------------------------------------------------------------------------
    |
    | This option controls the log channel that should be used to log warnings
    | regarding deprecated PHP and library features. This allows you to get
    | your application ready for upcoming major versions of dependencies.
    |
    */

    /*
     * `?:`, not a default argument — and the difference cost 12 MB of log and a
     * page of 500s.
     *
     * `.env` says `LOG_DEPRECATIONS_CHANNEL=null`. Laravel's env parser reads an
     * unquoted `null` as **PHP null**, and a default argument only applies when
     * the key is *missing*, never when it is present and null. So this resolved
     * to null, `LogManager` could not find a channel by that name, and every
     * deprecation notice raised `InvalidArgumentException: Log [deprecations]
     * is not defined` instead.
     *
     * Which is worse than it sounds. The exception is thrown from inside
     * `HandleExceptions` during the request, so a harmless deprecation notice
     * became an HTTP 500: 259 of them on `/api/v1/games/{slug}` in one hour on
     * 17.08.2026, and 12 MB of emergency-logger output in `laravel.log`.
     *
     * The `null` channel it wants has existed the whole time, ten lines below.
     * Nothing was ever asking for it.
     */
    'deprecations' => [
        'channel' => env('LOG_DEPRECATIONS_CHANNEL') ?: 'null',
        'trace' => env('LOG_DEPRECATIONS_TRACE', false),
    ],

    /*
    |--------------------------------------------------------------------------
    | Log Channels
    |--------------------------------------------------------------------------
    |
    | Here you may configure the log channels for your application. Laravel
    | utilizes the Monolog PHP logging library, which includes a variety
    | of powerful log handlers and formatters that you're free to use.
    |
    | Available drivers: "single", "daily", "slack", "syslog",
    |                    "errorlog", "monolog", "custom", "stack"
    |
    */

    'channels' => [
        /*
         * Linking a store account, at a level the production LOG_LEVEL cannot
         * discard.
         *
         * Production runs LOG_LEVEL=error, and every diagnostic the five
         * platform services write is a warning or an info. So when PlayStation
         * linking failed for every reader who ever tried it, the log held
         * nothing at all — not the status Sony returned, not the fields it
         * sent back. Two separate investigations went looking and found an
         * empty file.
         *
         * These are a handful of lines per day: five providers, a few dozen
         * links a week. Cheap to keep, and the only witness to a class of
         * failure that leaves no other trace.
         */
        'connections' => [
            'driver' => 'daily',
            'path' => storage_path('logs/connections.log'),
            'level' => 'debug',
            'days' => 14,
            'replace_placeholders' => true,
        ],

        /*
         * What LOG_STACK names, minus the removed `telegram` channel, plus the
         * error tracker wherever it has an address. Both rules, and why, are
         * in App\Support\LogStack.
         */
        'stack' => [
            'driver' => 'stack',
            'channels' => LogStack::channels(
                (string) env('LOG_STACK', 'single'),
                (bool) env('SENTRY_LARAVEL_DSN', env('SENTRY_DSN')),
            ),
            'ignore_exceptions' => false,
        ],

        /*
         * GlitchTip, through the Sentry SDK (config/sentry.php).
         *
         * This channel is the only thing that hands the tracker anything, and
         * it is enough: an uncaught exception is logged by Laravel's handler
         * with the exception in its context, a caught one by whoever caught
         * it, and a plain `Log::error()` line arrives as a message. That is
         * why bootstrap/app.php does NOT also call Integration::handles() —
         * the two together report every uncaught exception twice.
         *
         * `error` and not LOG_LEVEL: a box that logs at `debug` and happens to
         * have a DSN must not pour its debug lines into the tracker.
         */
        'sentry' => [
            'driver' => 'sentry',
            'level' => 'error',
            'bubble' => true,
            'report_exceptions' => true,
        ],

        'single' => [
            'driver' => 'single',
            'path' => storage_path('logs/laravel.log'),
            'level' => env('LOG_LEVEL', 'debug'),
            'replace_placeholders' => true,
        ],

        'daily' => [
            'driver' => 'daily',
            'path' => storage_path('logs/laravel.log'),
            'level' => env('LOG_LEVEL', 'debug'),
            'days' => env('LOG_DAILY_DAYS', 14),
            'replace_placeholders' => true,
        ],

        'slack' => [
            'driver' => 'slack',
            'url' => env('LOG_SLACK_WEBHOOK_URL'),
            'username' => env('LOG_SLACK_USERNAME', 'Laravel Log'),
            'emoji' => env('LOG_SLACK_EMOJI', ':boom:'),
            'level' => env('LOG_LEVEL', 'critical'),
            'replace_placeholders' => true,
        ],

        'papertrail' => [
            'driver' => 'monolog',
            'level' => env('LOG_LEVEL', 'debug'),
            'handler' => env('LOG_PAPERTRAIL_HANDLER', SyslogUdpHandler::class),
            'handler_with' => [
                'host' => env('PAPERTRAIL_URL'),
                'port' => env('PAPERTRAIL_PORT'),
                'connectionString' => 'tls://'.env('PAPERTRAIL_URL').':'.env('PAPERTRAIL_PORT'),
            ],
            'processors' => [PsrLogMessageProcessor::class],
        ],

        'stderr' => [
            'driver' => 'monolog',
            'level' => env('LOG_LEVEL', 'debug'),
            'handler' => StreamHandler::class,
            'handler_with' => [
                'stream' => 'php://stderr',
            ],
            'formatter' => env('LOG_STDERR_FORMATTER'),
            'processors' => [PsrLogMessageProcessor::class],
        ],

        'syslog' => [
            'driver' => 'syslog',
            'level' => env('LOG_LEVEL', 'debug'),
            'facility' => env('LOG_SYSLOG_FACILITY', LOG_USER),
            'replace_placeholders' => true,
        ],

        'errorlog' => [
            'driver' => 'errorlog',
            'level' => env('LOG_LEVEL', 'debug'),
            'replace_placeholders' => true,
        ],

        'null' => [
            'driver' => 'monolog',
            'handler' => NullHandler::class,
        ],

        'emergency' => [
            'path' => storage_path('logs/laravel.log'),
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Custom Logging Options
    |--------------------------------------------------------------------------
    |
    | MONITORING: Performance and security logging configuration
    | Used by App\Services\LoggingService
    |
    */

    // Log all API requests (disable in production for performance)
    'log_api_requests' => env('LOG_API_REQUESTS', false),

    // Log performance metrics
    'log_performance' => env('LOG_PERFORMANCE', false),

    // Slow query threshold in milliseconds
    'slow_query_threshold' => env('SLOW_QUERY_THRESHOLD', 1000),

];
