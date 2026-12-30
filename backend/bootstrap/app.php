<?php

use App\Http\Middleware\AttachRewards;
use App\Http\Middleware\CheckUserBan;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\TrackUserActivity;
use App\Http\Middleware\VerifyDiscordBot;
use App\Services\OauthHandshake;
use App\Support\TrustedProxies;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Routing\Exceptions\InvalidSignatureException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Trusting every proxy means trusting every client: with `at: '*'`,
        // `$request->ip()` is whatever the caller puts in X-Forwarded-For. That
        // silently defeated all three IP-based controls at once — the API rate
        // limiter, the giveaway per-network entry cap, and the article-view
        // fingerprint — because each one keys off an attacker-chosen value.
        //
        // Laravel walks the forwarded chain from the right and stops at the
        // first address that is not a trusted proxy, so a spoofed prefix is
        // discarded: Cloudflare and nginx append the true peer after it.
        //
        // Set TRUSTED_PROXIES=* to restore the old behaviour if the proxy
        // topology here turns out to differ.
        $middleware->trustProxies(at: TrustedProxies::at());

        // SECURITY: Exclude routes from CSRF verification
        // - PayPal webhook: verified by PayPal signature
        // - Contact form: public endpoint, protected by rate limiting (3/10min)
        // - Article view tracking: public endpoint, protected by fingerprint throttling (30min)
        $middleware->validateCsrfTokens(except: [
            'api/v1/webhooks/paypal',
            'api/v1/contact',
            'api/v1/articles/*/view',
        ]);

        // Read on the way back from a provider, where nothing decrypts it.
        $middleware->encryptCookies(except: [OauthHandshake::COOKIE]);

        // SECURITY: Stateful API domains for Sanctum CSRF protection
        $middleware->statefulApi();

        // SECURITY: every API route gets the 'api' limiter. Without this call
        // Laravel builds the group with a null limiter, so only routes that
        // said `throttle:` explicitly were metered — which left password
        // changes, account deletion, orders, messages and the whole clan
        // surface completely unlimited.
        $middleware->throttleApi('api');

        // SECURITY: Add security headers to all responses
        $middleware->append(SecurityHeaders::class);

        // Track authenticated users as online (who is online in the chat)
        $middleware->appendToGroup('api', TrackUserActivity::class);
        $middleware->appendToGroup('api', CheckUserBan::class);
        // Last in, so it sees a response every other middleware has finished
        // with: what this request earned, attached to the answer that reports
        // it. Everything that pays out was doing so silently.
        $middleware->appendToGroup('api', AttachRewards::class);

        $middleware->alias([
            'ban.check' => CheckUserBan::class,
            'discord.bot' => VerifyDiscordBot::class,
        ]);

        $middleware->redirectGuestsTo(function ($request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return null; // Don't redirect, let exception handler deal with it
            }

            return route('filament.admin.auth.login');
        });
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        /*
         * An API route answers in JSON whether or not the caller thought to ask.
         *
         * Laravel decides that from `expectsJson()` alone, which reads the
         * Accept header. A client that omits it — curl, a webhook, a mobile
         * build with a stale interceptor — was answered as if it were a browser:
         * a validation failure tried to redirect back with the errors in the
         * session, the API group has no session, and the reader got
         * "Session store not set" as a 500. Not-found and forbidden came back
         * as HTML error pages to something waiting for a JSON body.
         *
         * The path decides, because on `api/*` there is no other correct answer.
         */
        $exceptions->shouldRenderJsonWhen(
            fn ($request) => $request->is('api/*') || $request->expectsJson()
        );

        $exceptions->render(function (AuthenticationException $e, $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Unauthenticated.',
                ], 401);
            }
        });

        /*
         * The one API address a person opens by hand: the link in the
         * confirmation mail. When it has expired, or lost a character on the
         * way, the rule above answered a line of JSON on a blank page. A
         * browser goes to the sign-in page, which says what to do next; a
         * caller that asked for JSON still gets its 403.
         */
        $exceptions->render(function (InvalidSignatureException $e, $request) {
            if ($request->routeIs('verification.verify') && ! $request->expectsJson()) {
                return redirect()->away(config('app.site_url').'/login?error=verify_link');
            }
        });
    })->create();
